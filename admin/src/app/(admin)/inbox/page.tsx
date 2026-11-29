'use client';

import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import {
  ago,
  Badge,
  cx,
  dateTime,
  Empty,
  ErrorText,
  initials,
  Loading,
  PageHeader,
  Panel,
  SearchInput,
  Segmented,
} from '@/components/ui';
import { useConversations } from '@/lib/queries';
import { ConversationSource, ConversationStatus, SOURCE_LABELS } from '@/lib/types';

export default function InboxPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ConversationStatus | 'all'>('open');
  const [source, setSource] = useState<ConversationSource | 'all'>('all');
  const deferred = useDeferredValue(search.trim());
  const conversations = useConversations({
    search: deferred || undefined,
    status: status === 'all' ? undefined : status,
    source: source === 'all' ? undefined : source,
  });
  const unread = conversations.data?.filter((c) => c.unread).length ?? 0;

  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle="Everyone who contacted the club: the website's form, email to the club's address, and members' support chats from the app. Chats are answered in the app; everything else by email."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Segmented
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'closed', label: 'Closed' },
            { value: 'all', label: 'All' },
          ]}
        />
        <Segmented
          label="Came from"
          value={source}
          onChange={setSource}
          options={[
            { value: 'all', label: 'Anywhere' },
            { value: 'form', label: 'Website form' },
            { value: 'app', label: 'App chat' },
            { value: 'email', label: 'Email' },
          ]}
        />
        <SearchInput
          placeholder="Names, emails, subjects and messages"
          aria-label="Search the inbox"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:ml-auto sm:w-80"
        />
      </div>
      <ErrorText error={conversations.error} />
      <Panel
        title="Conversations"
        meta={
          conversations.data
            ? `${conversations.data.length}${unread ? ` · ${unread} unread` : ''}`
            : undefined
        }
        flush
      >
        {conversations.isPending ? (
          <Loading />
        ) : conversations.data?.length === 0 ? (
          <Empty>
            {deferred || source !== 'all'
              ? 'Nothing matches that.'
              : status === 'closed'
                ? 'No closed conversations.'
                : 'Nothing waiting.'}
          </Empty>
        ) : (
          <ul className="divide-y divide-surface-high/80">
            {conversations.data?.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/inbox/${c.id}`}
                  className={cx(
                    'group grid grid-cols-[36px_minmax(0,1fr)_auto] items-start gap-x-3 px-5 py-3 transition-colors hover:bg-surface-mid/60',
                    c.unread && 'bg-gold/[0.045]',
                  )}
                >
                  <span
                    className={cx(
                      'relative flex size-9 items-center justify-center rounded-full text-xs font-bold',
                      c.unread ? 'bg-gold/20 text-gold' : 'bg-surface-high text-outline',
                    )}
                  >
                    {initials(c.contactName || c.contactEmail)}
                    {c.unread && (
                      <span
                        aria-label="Unread"
                        className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-surface-low bg-gold"
                      />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span
                        className={cx(
                          'truncate',
                          c.unread ? 'font-bold text-on-surface' : 'font-semibold text-muted',
                        )}
                      >
                        {c.contactName || c.contactEmail}
                      </span>
                      {c.contactName && (
                        <span className="hidden truncate text-xs text-outline sm:inline">
                          {c.contactEmail}
                        </span>
                      )}
                      <Badge tone={c.source === 'email' ? 'neutral' : c.source === 'app' ? 'ok' : 'gold'}>
                        {SOURCE_LABELS[c.source]}
                      </Badge>
                      {c.member && <Badge tone="ok">Member</Badge>}
                      {c.status === 'closed' && <Badge>Closed</Badge>}
                    </span>
                    <span
                      dir="auto"
                      className={cx('mt-0.5 block truncate text-sm', c.unread ? 'text-on-surface' : 'text-outline')}
                    >
                      <span className="font-semibold">{c.subject}</span>
                      {c.preview && <span className="text-outline"> — {c.preview}</span>}
                    </span>
                  </span>
                  <time
                    className={cx('whitespace-nowrap pt-0.5 font-mono text-xs', c.unread ? 'text-gold' : 'text-outline')}
                    dateTime={c.lastMessageAt}
                    title={dateTime(c.lastMessageAt)}
                  >
                    {ago(c.lastMessageAt)}
                  </time>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
