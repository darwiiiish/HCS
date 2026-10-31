'use client';

import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormEvent, useRef, useState } from 'react';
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
import { api, API_URL } from '@/lib/api';
import { useApiMutation, useConversation } from '@/lib/queries';
import { useMemberTyping } from '@/lib/realtime';
import { DeliveryStatus, InboxMessage, REACTIONS, SOURCE_LABELS } from '@/lib/types';

/** How often the member's app is told the admin is still typing. */
const TYPING_PING_MS = 3_000;

export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queries = useQueryClient();
  const conversation = useConversation(id);
  const [reply, setReply] = useState('');
  const [replyTo, setReplyTo] = useState<InboxMessage | null>(null);
  const memberTyping = useMemberTyping(id, conversation.data?.lastMessageAt);
  const lastPing = useRef(0);
  const box = useRef<HTMLTextAreaElement>(null);

  const send = useApiMutation<{ message: string; replyToId?: string }>(
    (body) => ({ path: `/admin/conversations/${id}/reply`, method: 'POST', body }),
    [['conversations']],
  );
  const update = useApiMutation<{ status: 'open' | 'closed' }>(
    (body) => ({ path: `/admin/conversations/${id}`, method: 'PATCH', body }),
    [['conversations']],
  );
  const react = useApiMutation<{ messageId: string; emoji: string | null }>(
    ({ messageId, emoji }) => ({
      path: `/admin/conversations/${id}/messages/${messageId}/reaction`,
      method: 'PUT',
      body: { emoji },
    }),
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

  // A member's support chat is answered in their app, where they see the
  // admin typing; everything else is answered by email.
  const { chat } = c;
  const memberReadAt = c.memberReadAt ? new Date(c.memberReadAt) : null;
  const member = c.contactName || 'The member';

  const write = (text: string) => {
    setReply(text);
    if (!chat || !text.trim() || Date.now() - lastPing.current < TYPING_PING_MS) return;
    lastPing.current = Date.now();
    void api(`/admin/conversations/${id}/typing`, { method: 'POST' }).catch(() => undefined);
  };

  const answer = (message: InboxMessage) => {
    setReplyTo(message);
    box.current?.focus();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!reply.trim()) return;
    send.mutate(
      { message: reply.trim(), replyToId: replyTo?.id },
      {
        onSuccess: () => {
          setReply('');
          setReplyTo(null);
        },
      },
    );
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
      <ErrorText error={update.error ?? react.error} />

      <ol className="flex flex-col gap-4">
        {c.messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            from={c.contactName || c.contactEmail}
            member={member}
            seen={
              chat && message.direction === 'outbound'
                ? !!memberReadAt && memberReadAt >= new Date(message.createdAt)
                : undefined
            }
            onReply={chat ? () => answer(message) : undefined}
            onReact={
              chat
                ? (emoji) =>
                    react.mutate({
                      messageId: message.id,
                      emoji: message.reactions.support === emoji ? null : emoji,
                    })
                : undefined
            }
          />
        ))}
      </ol>
      {memberTyping && (
        <p className="mt-4 animate-pulse text-sm text-muted" aria-live="polite">
          {member} is typing…
        </p>
      )}

      <form onSubmit={submit} className="mt-8 flex flex-col gap-3 rounded-2xl border border-surface-high bg-surface-low p-4">
        <label htmlFor="reply" className="text-xs font-semibold uppercase tracking-wider text-muted">
          Reply
        </label>
        {replyTo && (
          <div className="flex items-start gap-3 rounded-xl border-l-4 border-gold bg-surface px-3 py-2 text-sm">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-gold">
                Answering {replyTo.direction === 'outbound' ? 'HCS Support' : member}
              </p>
              <p className="truncate text-muted" dir="auto">
                {replyTo.bodyText}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="text-muted hover:text-gold"
              aria-label="Stop answering this message"
            >
              ✕
            </button>
          </div>
        )}
        <Textarea
          id="reply"
          ref={box}
          rows={6}
          value={reply}
          onChange={(e) => write(e.target.value)}
          placeholder={`Write to ${c.contactName || c.contactEmail}…`}
          maxLength={10_000}
        />
        <ErrorText error={send.error} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-outline">
            {chat
              ? 'Shown in their support chat in the app. Nothing is emailed.'
              : `Emailed to ${c.contactEmail} from the club's address.`}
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

/**
 * One message. In a support chat, where answers go to the app rather than
 * by email, [seen] says whether the member has read support's message, and
 * [onReply] and [onReact] let the admin answer it or put an emoji on it.
 */
function MessageBubble({
  message,
  from,
  member,
  seen,
  onReply,
  onReact,
}: {
  message: InboxMessage;
  from: string;
  member: string;
  seen?: boolean;
  onReply?: () => void;
  onReact?: (emoji: string) => void;
}) {
  const [full, setFull] = useState(false);
  const [picking, setPicking] = useState(false);
  const outbound = message.direction === 'outbound';
  const { reactions, replyTo } = message;
  const kept = message.attachments.filter((a) => a.url);
  const listed = message.attachments.filter((a) => !a.url);

  return (
    <li className={cx('group flex flex-col gap-1', outbound ? 'items-end' : 'items-start')}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="font-semibold text-on-surface">
          {outbound ? (message.author?.fullName ?? 'Automatic reply') : from}
        </span>
        <time dateTime={message.createdAt}>{dateTime(message.createdAt)}</time>
        {outbound && seen === undefined && (
          <Badge tone={STATUS[message.deliveryStatus].tone}>{STATUS[message.deliveryStatus].label}</Badge>
        )}
        {seen !== undefined && (
          <span className={cx('font-semibold', seen ? 'text-sky-400' : 'text-muted')} title={seen ? 'Seen' : 'Sent'}>
            {seen ? '✓✓ Seen' : '✓ Sent'}
          </span>
        )}
        {message.spam && <Badge tone="danger">Possible spam</Badge>}
      </div>
      <div className="relative max-w-[min(42rem,100%)]">
        <div
          className={cx(
            'whitespace-pre-wrap break-words rounded-2xl border px-4 py-3 text-sm leading-relaxed',
            outbound ? 'border-gold/30 bg-gold/10' : 'border-surface-high bg-surface-low',
          )}
          dir="auto"
        >
          {replyTo && (
            <div className="mb-2 rounded-lg border-l-4 border-gold bg-surface/70 px-3 py-1.5">
              <p className="text-xs font-semibold text-gold">{replyTo.fromSupport ? 'HCS Support' : member}</p>
              <p className="line-clamp-2 text-xs text-muted">
                {replyTo.text || (replyTo.attachment === 'video' ? '🎥 Video' : replyTo.attachment ? '📷 Photo' : '')}
              </p>
            </div>
          )}
          {kept.length > 0 && (
            <div className={cx('flex flex-col gap-2', message.bodyText && 'mb-2')}>
              {kept.map((a) => (
                <KeptAttachment key={a.url} url={a.url!} contentType={a.contentType} filename={a.filename} />
              ))}
            </div>
          )}
          {full && message.fullText ? message.fullText : message.bodyText}
        </div>
        {(reactions.member || reactions.support) && (
          <span
            className={cx(
              'absolute -bottom-3 flex gap-0.5 rounded-full border border-surface-high bg-surface-low px-1.5 text-sm',
              outbound ? 'right-3' : 'left-3',
            )}
            title={[
              reactions.member && `${member}: ${reactions.member}`,
              reactions.support && `HCS Support: ${reactions.support}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          >
            {reactions.member}
            {reactions.support}
          </span>
        )}
      </div>
      {(onReply || onReact) && (
        <div
          className={cx(
            'flex items-center gap-2 text-xs text-muted transition-opacity',
            reactions.member || reactions.support ? 'mt-3' : '',
            picking ? 'opacity-100' : 'opacity-0 focus-within:opacity-100 group-hover:opacity-100',
          )}
        >
          {onReply && (
            <button onClick={onReply} className="hover:text-gold">
              Reply
            </button>
          )}
          {onReact &&
            (picking ? (
              <span className="flex gap-1 rounded-full border border-surface-high bg-surface-low px-2 py-0.5">
                {REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      onReact(emoji);
                      setPicking(false);
                    }}
                    className={cx(
                      'rounded-full px-0.5 text-base transition hover:scale-125',
                      reactions.support === emoji && 'bg-gold/20',
                    )}
                    aria-label={`React ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
              </span>
            ) : (
              <button onClick={() => setPicking(true)} className="hover:text-gold">
                React
              </button>
            ))}
        </div>
      )}
      {message.error && <p className="max-w-[42rem] text-xs text-danger">{message.error}</p>}
      {listed.length > 0 && (
        <p className="text-xs text-muted">
          Attachments (not kept; ask for them to be sent another way if needed):{' '}
          {listed.map((a) => `${a.filename} (${Math.ceil(a.size / 1024)} KB)`).join(', ')}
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

/**
 * A photo or a video a member sent from the app's chat, shown in the
 * bubble; opened full size in a new tab. A photo the browser cannot show
 * (an iPhone's HEIC, outside Safari) is a link to download instead.
 */
function KeptAttachment({ url, contentType, filename }: { url: string; contentType: string; filename: string }) {
  const [broken, setBroken] = useState(false);
  const href = `${API_URL}${url}`;
  if (contentType.startsWith('video/')) {
    return (
      <video
        src={href}
        controls
        preload="metadata"
        playsInline
        className="max-h-80 w-full max-w-sm rounded-xl bg-black"
      />
    );
  }
  if (broken) {
    return (
      <a href={href} download={filename} className="text-xs text-gold underline">
        Download {filename}
      </a>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" title="Open full size">
      {/* eslint-disable-next-line @next/next/no-img-element -- a signed link Next cannot optimise */}
      <img
        src={href}
        alt={filename}
        loading="lazy"
        onError={() => setBroken(true)}
        className="max-h-80 w-auto max-w-full rounded-xl object-contain"
      />
    </a>
  );
}
