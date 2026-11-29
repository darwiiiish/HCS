'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { HorseFormModal } from '@/components/horse-form';
import { HorseRows } from '@/components/horse-rows';
import {
  Badge,
  Button,
  Card,
  dateTime,
  Empty,
  ErrorText,
  Loading,
  PageHeader,
  Select,
} from '@/components/ui';
import { ResetPasswordModal, UserFormModal } from '@/components/user-forms';
import { useApiMutation, useHorses, useUser } from '@/lib/queries';
import { languageLabel, planLabel } from '@/lib/types';

export default function UserPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const user = useUser(id);
  const theirs = useHorses({ ownerId: id });
  const all = useHorses();
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [adding, setAdding] = useState(false);
  const [assignId, setAssignId] = useState('');

  const setActive = useApiMutation<boolean>(
    (isActive) => ({ path: `/admin/users/${id}`, method: 'PATCH', body: { isActive } }),
    [['users']],
  );
  const remove = useApiMutation<void>(() => ({ path: `/admin/users/${id}`, method: 'DELETE' }), [
    ['users'],
    ['horses'],
  ]);
  const assign = useApiMutation<{ horseId: string; ownerId: string | null }>(
    ({ horseId, ownerId }) => ({
      path: `/admin/horses/${horseId}`,
      method: 'PATCH',
      body: { ownerId },
    }),
    [['horses'], ['users']],
  );

  if (user.isPending) return <Loading />;
  if (!user.data) return <ErrorText error={user.error} />;
  const member = user.data;
  const assignable = all.data?.filter((horse) => horse.owner?.id !== id) ?? [];

  return (
    <>
      <PageHeader
        back={{ href: '/users', label: 'Members' }}
        title={member.fullName}
        subtitle={member.email}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>Edit</Button>
            <Button onClick={() => setResetting(true)}>Reset password</Button>
            {!member.deletedAt && (
              <Button
                variant={member.isActive ? 'danger' : 'secondary'}
                busy={setActive.isPending}
                onClick={() => setActive.mutate(!member.isActive)}
              >
                {member.isActive ? 'Deactivate' : 'Reactivate'}
              </Button>
            )}
          </>
        }
      />
      <div className="mb-6 flex gap-2">
        <Badge tone={member.role === 'admin' ? 'gold' : 'neutral'}>{member.role}</Badge>
        <Badge tone={member.plan === 'diagnosing' ? 'ok' : 'neutral'}>{planLabel(member.plan)}</Badge>
        <Badge tone={member.isActive ? 'ok' : 'danger'}>
          {member.deletedAt
            ? 'Deleted by member'
            : member.isActive
              ? 'Active'
              : 'Deactivated — signed out of the app'}
        </Badge>
        {member.languages.map((language) => (
          <Badge key={language} tone={language === member.language ? 'gold' : 'neutral'}>
            {languageLabel(language)}
            {language === member.language && member.languages.length > 1 ? ' — in use' : ''}
          </Badge>
        ))}
      </div>
      <ErrorText error={setActive.error ?? remove.error ?? assign.error} />

      {member.deletedAt && (
        <Card className="mb-6 border-danger/40">
          <h2 className="mb-2 font-serif text-xl text-danger">Deleted by the member</h2>
          <p className="mb-4 text-sm text-muted">
            {member.fullName} deleted their account from the app on {dateTime(member.deletedAt)}.
            It is disabled: they cannot sign in, and their horses and support chat are kept until{' '}
            <strong>{dateTime(member.purgeAt)}</strong>, when it is deleted for good on its own.
            Before then, restore it if they ask for it back (they sign in again with the same
            email and password), or delete it for good now.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              busy={setActive.isPending}
              onClick={() => {
                if (confirm(`Restore ${member.fullName}'s account? They can sign in to the app again.`)) {
                  setActive.mutate(true);
                }
              }}
            >
              Restore account
            </Button>
            <Button
              variant="danger"
              busy={remove.isPending}
              onClick={() => {
                if (confirm(`Delete ${member.fullName} permanently? This cannot be undone.`)) {
                  remove.mutate(undefined, { onSuccess: () => router.replace('/users') });
                }
              }}
            >
              Delete permanently
            </Button>
          </div>
        </Card>
      )}

      <Card className="mb-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl">Horses</h2>
          <div className="flex flex-wrap gap-2">
            <Select
              value={assignId}
              onChange={(e) => setAssignId(e.target.value)}
              className="w-64"
              aria-label="Horse to assign"
            >
              <option value="">Assign an existing horse…</option>
              {assignable.map((horse) => (
                <option key={horse.id} value={horse.id}>
                  {horse.name}
                  {horse.owner ? ` (now ${horse.owner.fullName})` : ' (unassigned)'}
                </option>
              ))}
            </Select>
            <Button
              disabled={!assignId}
              busy={assign.isPending}
              onClick={() =>
                assign.mutate(
                  { horseId: assignId, ownerId: id },
                  { onSuccess: () => setAssignId('') },
                )
              }
            >
              Assign
            </Button>
            <Button variant="primary" onClick={() => setAdding(true)}>
              New horse
            </Button>
          </div>
        </div>
        {theirs.isPending ? (
          <Loading />
        ) : theirs.data?.length ? (
          <HorseRows
            horses={theirs.data}
            action={(horse) => (
              <Button
                variant="ghost"
                onClick={() => assign.mutate({ horseId: horse.id, ownerId: null })}
              >
                Unassign
              </Button>
            )}
          />
        ) : (
          <Empty>No horses yet. The app shows them an empty yard.</Empty>
        )}
      </Card>

      {!member.deletedAt && (
        <Card>
          <h2 className="mb-2 font-serif text-xl text-danger">Delete member</h2>
          <p className="mb-4 text-sm text-muted">
            Signs them out everywhere and removes the account. Their horses stay, unassigned.
          </p>
          <Button
            variant="danger"
            busy={remove.isPending}
            onClick={() => {
              if (confirm(`Delete ${member.fullName}? This cannot be undone.`)) {
                remove.mutate(undefined, { onSuccess: () => router.replace('/users') });
              }
            }}
          >
            Delete {member.fullName}
          </Button>
        </Card>
      )}

      {editing && <UserFormModal user={member} onClose={() => setEditing(false)} />}
      {resetting && <ResetPasswordModal user={member} onClose={() => setResetting(false)} />}
      {adding && <HorseFormModal defaultOwnerId={id} onClose={() => setAdding(false)} />}
    </>
  );
}
