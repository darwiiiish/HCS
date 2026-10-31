'use client';

import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import {
  Badge,
  Button,
  Empty,
  ErrorText,
  Input,
  Loading,
  PageHeader,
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
            New member
          </Button>
        }
      />
      <Input
        placeholder="Search by name or email"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-4 max-w-sm"
      />
      <ErrorText error={users.error} />
      {users.isPending ? (
        <Loading />
      ) : users.data?.length === 0 ? (
        <Empty>No members{deferred ? ' match that search' : ' yet'}.</Empty>
      ) : (
        <Table head={['Name', 'Email', 'Role', 'Plan', 'Horses', 'Languages', 'Status']}>
          {users.data?.map((user) => (
            <tr key={user.id} className="hover:bg-surface-low">
              <td className="px-4 py-3 font-semibold">
                <Link href={`/users/${user.id}`} className="hover:text-gold">
                  {user.fullName}
                </Link>
              </td>
              <td className="px-4 py-3 text-muted">{user.email}</td>
              <td className="px-4 py-3">
                <Badge tone={user.role === 'admin' ? 'gold' : 'neutral'}>{user.role}</Badge>
              </td>
              <td className="px-4 py-3">
                <Badge tone={user.plan === 'diagnosing' ? 'ok' : 'neutral'}>{planLabel(user.plan)}</Badge>
              </td>
              <td className="px-4 py-3">{user.horseCount ?? 0}</td>
              <td className="px-4 py-3 text-muted">
                {user.languages.map(languageLabel).join(', ')}
              </td>
              <td className="px-4 py-3">
                <Badge tone={user.isActive ? 'ok' : 'danger'}>
                  {user.deletedAt ? 'Deleted by member' : user.isActive ? 'Active' : 'Deactivated'}
                </Badge>
              </td>
            </tr>
          ))}
        </Table>
      )}
      {creating && <UserFormModal onClose={() => setCreating(false)} />}
    </>
  );
}
