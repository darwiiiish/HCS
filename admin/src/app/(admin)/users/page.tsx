'use client';

import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { Icon } from '@/components/icons';
import {
  Badge,
  Button,
  Empty,
  ErrorText,
  initials,
  Loading,
  PageHeader,
  Panel,
  SearchInput,
  Table,
} from '@/components/ui';
import { UserFormModal } from '@/components/user-forms';
import { languageLabel, planLabel } from '@/lib/types';
import { useUsers } from '@/lib/queries';

export default function UsersPage() {
  const [search, setSearch] = useState('');
  const deferred = useDeferredValue(search.trim());
  const users = useUsers(deferred);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader
        title="Members"
        subtitle="Everyone who can sign in to the app, and the admins who run it."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={16} />
            New member
          </Button>
        }
      />
      <ErrorText error={users.error} />
      <Panel
        title="All members"
        meta={users.data ? `${users.data.length}` : undefined}
        actions={
          <SearchInput
            placeholder="Name or email"
            aria-label="Search members"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-72"
          />
        }
        flush
      >
        {users.isPending ? (
          <Loading />
        ) : users.data?.length === 0 ? (
          <Empty>No members{deferred ? ' match that search' : ' yet'}.</Empty>
        ) : (
          <Table head={['Member', 'Role', 'Plan', 'Horses', 'Languages', 'Status']} bare>
            {users.data?.map((user) => (
              <tr key={user.id}>
                <td className="px-4 py-2.5">
                  <Link href={`/users/${user.id}`} className="group flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-high text-xs font-bold text-muted">
                      {initials(user.fullName)}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold group-hover:text-gold">{user.fullName}</span>
                      <span className="block truncate text-xs text-outline">{user.email}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={user.role === 'admin' ? 'gold' : 'neutral'}>
                    {user.role === 'admin' ? 'Admin' : 'Member'}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 text-muted">{planLabel(user.plan)}</td>
                <td className="px-4 py-2.5 font-mono text-[13px]">{user.horseCount ?? 0}</td>
                <td className="px-4 py-2.5 text-muted">
                  {user.languages.map(languageLabel).join(', ')}
                </td>
                <td className="px-4 py-2.5">
                  <Badge tone={user.deletedAt ? 'warn' : user.isActive ? 'ok' : 'danger'}>
                    {user.deletedAt ? 'Deleted by member' : user.isActive ? 'Active' : 'Deactivated'}
                  </Badge>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {creating && <UserFormModal onClose={() => setCreating(false)} />}
    </>
  );
}
