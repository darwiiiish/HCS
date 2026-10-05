'use client';

import { FormEvent, useState } from 'react';
import { useApiMutation } from '@/lib/queries';
import type { Role, User } from '@/lib/types';
import { Button, ErrorText, Field, Input, Modal, Select } from './ui';

/** Creates a member (or admin) with a first password, or edits one. */
export function UserFormModal({ user, onClose }: { user?: User; onClose: () => void }) {
  const [email, setEmail] = useState(user?.email ?? '');
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'member');
  const [password, setPassword] = useState('');
  const save = useApiMutation<void>(
    () =>
      user
        ? { path: `/admin/users/${user.id}`, method: 'PATCH', body: { email, fullName, role } }
        : { path: '/admin/users', method: 'POST', body: { email, fullName, role, password } },
    [['users']],
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }

  return (
    <Modal title={user ? 'Edit member' : 'New member'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Full name">
          <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </Field>
        <Field label="Email" hint="What they sign in to the app with.">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Role" hint="Admins sign in here; members use the mobile app.">
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </Select>
        </Field>
        {!user && (
          <Field label="First password" hint="At least 8 characters. Give it to the member.">
            <Input
              type="text"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        )}
        <ErrorText error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            {user ? 'Save' : 'Create member'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** Sets a new password; the member is signed out of every device. */
export function ResetPasswordModal({ user, onClose }: { user: User; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const reset = useApiMutation<void>(
    () => ({ path: `/admin/users/${user.id}/reset-password`, method: 'POST', body: { password } }),
    [],
  );

  return (
    <Modal title={`New password for ${user.fullName}`} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          reset.mutate(undefined, { onSuccess: onClose });
        }}
        className="flex flex-col gap-4"
      >
        <p className="text-sm text-muted">
          They are signed out of the app straight away and sign back in with this one.
        </p>
        <Field label="New password" hint="At least 8 characters.">
          <Input
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <ErrorText error={reset.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" busy={reset.isPending}>
            Set password
          </Button>
        </div>
      </form>
    </Modal>
  );
}
