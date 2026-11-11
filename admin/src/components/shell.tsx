'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { signOut } from '@/lib/api';
import { useUnreadCount } from '@/lib/queries';
import { RealtimeSync } from '@/lib/realtime';
import { useSession } from '@/lib/session';
import { cx } from './ui';

const NAV = [
  { href: '/inbox', label: 'Inbox' },
  { href: '/users', label: 'Members' },
  { href: '/horses', label: 'Horses' },
  { href: '/vitals', label: 'Vitals' },
  { href: '/monitor', label: 'Live monitor' },
  { href: '/stalls', label: 'Stalls & cameras' },
  { href: '/test-lab', label: 'Test Lab' },
  { href: '/system', label: 'System' },
  { href: '/server-health', label: 'Server health' },
];

/** Every signed-in page: the navigation, and live updates while open. */
export function Shell({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (session === 'signedOut') router.replace('/login');
  }, [session, router]);

  if (session !== 'signedIn') {
    return <p className="p-10 text-center text-sm text-muted">Checking your session…</p>;
  }

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <RealtimeSync />
      <aside className="border-b border-surface-high bg-surface-low md:w-60 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between px-5 py-5 md:block">
          <Link href="/users" className="font-serif text-2xl tracking-wide text-gold">
            HCS
          </Link>
          <p className="hidden text-xs uppercase tracking-widest text-outline md:mt-1 md:block">
            Stable admin
          </p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:pb-0">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cx(
                'flex items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold',
                path.startsWith(item.href)
                  ? 'bg-gold/15 text-gold'
                  : 'text-muted hover:bg-surface-high hover:text-on-surface',
              )}
            >
              {item.label}
              {item.href === '/inbox' && <UnreadBadge />}
            </Link>
          ))}
          <button
            onClick={() => signOut().then(() => router.replace('/login'))}
            className="whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm font-semibold text-muted hover:text-danger md:mt-6"
          >
            Sign out
          </button>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}

/** How many open conversations have something no admin has read yet. */
function UnreadBadge() {
  const unread = useUnreadCount();
  const count = unread.data?.count ?? 0;
  if (!count) return null;
  return (
    <span
      aria-label={`${count} unread`}
      className="rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-surface"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}
