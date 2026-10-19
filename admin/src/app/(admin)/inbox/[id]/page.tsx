'use client';

import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import {
  Badge,
  Button,
  cx,
  dateTime,
  ErrorText,
  Loading,
  PageHeader,
  Textarea,
} from '@/components/ui';
import { api } from '@/lib/api';
import { useApiMutation, useConversation } from '@/lib/queries';
import { DeliveryStatus, InboxMessage, SOURCE_LABELS } from '@/lib/types';

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queries = useQueryClient();
  const conversation = useConversation(id);
  const [reply, setReply] = useState('');

  const send = useApiMutation<string>(
    (message) => ({ path: `/admin/conversations/${id}/reply`, method: 'POST', body: { message } }),
    [['conversations']],
  );
  const update = useApiMutation<{ status: 'open' | 'closed' }>(
    (body) => ({ path: `/admin/conversations/${id}`, method: 'PATCH', body }),
    [['conversations']],
  );

  if (conversation.isPending) return <Loading />;
  if (!conversation.data) return <ErrorText error={conversation.error} />;
  const c = conversation.data;

  // Back to the Inbox first: while this page is open, reading the thread
  // again would mark it read again.
  const markUnread = async () => {
    router.push('/inbox');
    await api(`/admin/conversations/${id}`, { method: 'PATCH', body: { unread: true } });
    await queries.invalidateQueries({ queryKey: ['conversations'] });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!reply.trim()) return;
    send.mutate(reply.trim(), { onSuccess: () => setReply('') });
  };

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/inbox" className="text-muted hover:text-gold">
          ← Inbox
        </Link>
      </p>
      <PageHeader
        title={c.subject}
        subtitle={c.contactName ? `${c.contactName} · ${c.contactEmail}` : c.contactEmail}
        actions={
          <>
            <Button variant="ghost" onClick={() => void markUnread()}>
              Mark unread
            </Button>
            <Button
              busy={update.isPending}
              onClick={() => update.mutate({ status: c.status === 'open' ? 'closed' : 'open' })}
            >
              {c.status === 'open' ? 'Close' : 'Reopen'}
            </Button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <Badge tone={c.source === 'email' ? 'neutral' : 'gold'}>{SOURCE_LABELS[c.source]}</Badge>
        {c.member && (
          <Link href={`/users/${c.member.id}`} className="hover:text-gold">
            <Badge tone="ok">Member · {c.member.fullName}</Badge>
          </Link>
        )}
        {c.status === 'closed' && <Badge>Closed</Badge>}
        <span className="text-xs text-outline">Started {dateTime(c.createdAt)}</span>
      </div>
      <ErrorText error={update.error} />

      <ol className="flex flex-col gap-4">
        {c.messages.map((message) => (
          <MessageBubble key={message.id} message={message} from={c.contactName || c.contactEmail} />
        ))}
      </ol>

      <form onSubmit={submit} className="mt-8 flex flex-col gap-3 rounded-2xl border border-surface-high bg-surface-low p-4">
        <label htmlFor="reply" className="text-xs font-semibold uppercase tracking-wider text-muted">
          Reply
        </label>
        <Textarea
          id="reply"
          rows={6}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder={`Write to ${c.contactName || c.contactEmail}…`}
          maxLength={10_000}
        />
        <ErrorText error={send.error} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-outline">
            Emailed to {c.contactEmail} from the club&apos;s address
            {c.member ? ', and shown in their app' : ''}.
          </p>
          <Button variant="primary" type="submit" busy={send.isPending} disabled={!reply.trim()}>
            Send reply
          </Button>
        </div>
      </form>
    </>
  );
}

const STATUS: Record<DeliveryStatus, { label: string; tone: 'neutral' | 'gold' | 'ok' | 'danger' }> = {
  received: { label: 'Received', tone: 'neutral' },
  queued: { label: 'Sending…', tone: 'neutral' },
  sent: { label: 'Sent', tone: 'gold' },
  delivered: { label: 'Delivered', tone: 'ok' },
  bounced: { label: 'Bounced', tone: 'danger' },
  complained: { label: 'Marked as spam', tone: 'danger' },
  failed: { label: 'Not sent', tone: 'danger' },
};

function MessageBubble({ message, from }: { message: InboxMessage; from: string }) {
  const [full, setFull] = useState(false);
  const outbound = message.direction === 'outbound';
  const status = STATUS[message.deliveryStatus];

  return (
    <li className={cx('flex flex-col gap-1', outbound ? 'items-end' : 'items-start')}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="font-semibold text-on-surface">
          {outbound ? (message.author?.fullName ?? 'Automatic reply') : from}
        </span>
        <time dateTime={message.createdAt}>{dateTime(message.createdAt)}</time>
        {outbound && <Badge tone={status.tone}>{status.label}</Badge>}
        {message.spam && <Badge tone="danger">Possible spam</Badge>}
      </div>
      <div
        className={cx(
          'max-w-[min(42rem,100%)] whitespace-pre-wrap break-words rounded-2xl border px-4 py-3 text-sm leading-relaxed',
          outbound ? 'border-gold/30 bg-gold/10' : 'border-surface-high bg-surface-low',
        )}
        dir="auto"
      >
        {full && message.fullText ? message.fullText : message.bodyText}
      </div>
      {message.error && <p className="max-w-[42rem] text-xs text-danger">{message.error}</p>}
      {message.attachments.length > 0 && (
        <p className="text-xs text-muted">
          Attachments (not kept; ask for them to be sent another way if needed):{' '}
          {message.attachments.map((a) => `${a.filename} (${Math.ceil(a.size / 1024)} KB)`).join(', ')}
        </p>
      )}
      {message.fullText && message.direction === 'inbound' && (
        <button onClick={() => setFull(!full)} className="text-xs text-muted hover:text-gold">
          {full ? 'Hide the quoted email' : 'Show the whole email'}
        </button>
      )}
    </li>
  );
}
