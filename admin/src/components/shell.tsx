'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { signOut } from '@/lib/api';
import { useUnreadCount } from '@/lib/queries';
import { RealtimeSync } from '@/lib/realtime';
import { alerts, useServerHealth } from '@/lib/server-health';
import { useSession } from '@/lib/session';
import { Icon, type IconName } from './icons';
import { RebootNotice } from './reboot-notice';
import { cx } from './ui';

type Item = { href: string; label: string; icon: IconName; count?: 'unread' | 'alerts' };

const NAV: { title: string; items: Item[] }[] = [
  {
    title: 'Stable',
    items: [
      { href: '/overview', label: 'Overview', icon: 'overview' },
      { href: '/monitor', label: 'Live monitor', icon: 'monitor' },
      { href: '/horses', label: 'Horses', icon: 'horse' },
      { href: '/users', label: 'Members', icon: 'members' },
      { href: '/inbox', label: 'Inbox', icon: 'inbox', count: 'unread' },
    ],
  },
  {
    title: 'Setup',
    items: [
      { href: '/stalls', label: 'Stalls & cameras', icon: 'stalls' },
      { href: '/vitals', label: 'Vitals goals', icon: 'vitals' },
    ],
  },
  {
    title: 'System',
    items: [
      { href: '/system', label: 'Architecture', icon: 'system' },
      { href: '/server-health', label: 'Server health', icon: 'server', count: 'alerts' },
      { href: '/test-lab', label: 'Test Lab', icon: 'lab' },
    ],
  },
];

/** Every signed-in page: the navigation, and live updates while open. */
export function Shell({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (session === 'signedOut') router.replace('/login');
  }, [session, router]);

  useEffect(() => setOpen(false), [path]);

  if (session !== 'signedIn') {
    return (
      <p className="flex min-h-screen items-center justify-center text-sm text-outline">
        Checking your session…
      </p>
    );
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[232px_minmax(0,1fr)]">
      <RealtimeSync />
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-surface-high bg-surface/95 px-4 backdrop-blur md:hidden">
        <Wordmark />
        <button
          onClick={() => setOpen(!open)}
          aria-label={open ? 'Close the menu' : 'Open the menu'}
          aria-expanded={open}
          className="rounded-lg p-2 text-muted hover:bg-surface-high"
        >
          <Icon name={open ? 'close' : 'menu'} size={20} />
        </button>
      </header>

      <aside
        className={cx(
          'border-r border-surface-high bg-surface-lowest',
          'fixed inset-x-0 bottom-0 top-14 z-30 overflow-y-auto md:sticky md:top-0 md:block md:h-screen',
          open ? 'block' : 'hidden',
        )}
      >
        <div className="flex h-full flex-col px-3 pb-4">
          <div className="hidden px-3 pb-6 pt-6 md:block">
            <Wordmark />
          </div>
          <nav aria-label="Admin" className="flex flex-col gap-5 pt-4 md:pt-0">
            {NAV.map((group) => (
              <div key={group.title}>
                <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-outline/80">
                  {group.title}
                </p>
                <ul className="flex flex-col gap-px">
                  {group.items.map((item) => (
                    <li key={item.href}>
                      <NavLink item={item} active={path.startsWith(item.href)} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <button
            onClick={() => signOut().then(() => router.replace('/login'))}
            className="mt-auto flex items-center gap-3 rounded-[10px] px-3 py-2 text-left text-sm font-semibold text-outline hover:bg-surface-high hover:text-danger"
          >
            <Icon name="signout" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-[1440px]"><RebootNotice />{children}</div>
      </main>
    </div>
  );
}

function Wordmark() {
  return (
    <Link href="/overview" className="flex items-baseline gap-2">
      <span className="font-serif text-2xl font-semibold tracking-wide text-gold">HCS</span>
      <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-outline">
        Stable admin
      </span>
    </Link>
  );
}

function NavLink({ item, active }: { item: Item; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'group flex items-center gap-3 rounded-[10px] px-3 py-2 text-sm font-semibold transition-colors',
        active
          ? 'bg-surface-high text-on-surface'
          : 'text-muted/90 hover:bg-surface-low hover:text-on-surface',
      )}
    >
      <Icon
        name={item.icon}
        className={active ? 'text-gold' : 'text-outline group-hover:text-muted'}
      />
      <span className="flex-1">{item.label}</span>
      {item.count === 'unread' && <UnreadCount />}
      {item.count === 'alerts' && <AlertCount />}
    </Link>
  );
}

/** How many open conversations have something no admin has read yet. */
function UnreadCount() {
  const unread = useUnreadCount();
  const count = unread.data?.count ?? 0;
  if (!count) return null;
  return (
    <span
      aria-label={`${count} unread`}
      className="min-w-5 rounded-full bg-gold px-1.5 text-center font-mono text-[11px] font-medium leading-5 text-on-gold"
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

/** How many things on the server are wrong right now. */
function AlertCount() {
  const health = useServerHealth();
  if (!health.data) return null;
  const list = alerts(health.data);
  if (!list.length) return null;
  const critical = list.some((a) => a.level === 'critical');
  return (
    <span
      aria-label={`${list.length} ${critical ? 'critical' : 'warning'} alerts`}
      className={cx(
        'min-w-5 rounded-full px-1.5 text-center font-mono text-[11px] font-medium leading-5',
        critical ? 'bg-danger text-on-gold' : 'bg-warn/20 text-warn',
      )}
    >
      {list.length}
    </span>
  );
}
