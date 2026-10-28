'use client';

import { FormEvent, useState } from 'react';
import { useApiMutation } from '@/lib/queries';
import {
  LANGUAGES,
  PLANS,
  type Language,
  type MembershipPlan,
  type Role,
  type User,
} from '@/lib/types';
import { Button, ErrorText, Field, Input, Modal, Select } from './ui';

/** Creates a member (or admin) with a first password, or edits one. */
export function UserFormModal({ user, onClose }: { user?: User; onClose: () => void }) {
  const [email, setEmail] = useState(user?.email ?? '');
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'member');
  const [plan, setPlan] = useState<MembershipPlan>(user?.plan ?? 'caring');
  const [languages, setLanguages] = useState<Language[]>(user?.languages ?? ['en']);
  const [password, setPassword] = useState('');
  const save = useApiMutation<void>(
    () =>
      user
        ? {
            path: `/admin/users/${user.id}`,
            method: 'PATCH',
            body: { email, fullName, role, plan, languages },
          }
        : {
            path: '/admin/users',
            method: 'POST',
            body: { email, fullName, role, plan, languages, password },
          },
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
        <div className="grid grid-cols-2 gap-4">
          <Field label="Role" hint="Admins sign in here; members use the mobile app.">
            <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
          <Field label="Plan" hint="What the member has signed up for.">
            <Select value={plan} onChange={(e) => setPlan(e.target.value as MembershipPlan)}>
              {PLANS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <LanguageChoice value={languages} onChange={setLanguages} />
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

/**
 * Which languages the member may switch the app between, from the menu in
 * the app. At least one stays ticked: the last one cannot be unticked.
 */
function LanguageChoice({
  value,
  onChange,
}: {
  value: Language[];
  onChange: (languages: Language[]) => void;
}) {
  function toggle(language: Language, on: boolean) {
    const next = on ? [...value, language] : value.filter((l) => l !== language);
    // Kept in the app's order, whatever order they were ticked in.
    onChange(LANGUAGES.map((l) => l.value).filter((l) => next.includes(l)));
  }

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
        App languages
      </legend>
      <div className="flex flex-wrap gap-2">
        {LANGUAGES.map((language) => {
          const checked = value.includes(language.value);
          const last = checked && value.length === 1;
          return (
            <label
              key={language.value}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                checked ? 'border-gold/60 text-on-surface' : 'border-surface-high text-muted'
              } ${last ? 'cursor-not-allowed' : 'cursor-pointer'}`}
              title={last ? 'A member needs at least one language' : undefined}
            >
              <input
                type="checkbox"
                className="accent-[var(--color-gold)]"
                checked={checked}
                disabled={last}
                onChange={(e) => toggle(language.value, e.target.checked)}
              />
              {language.label}
              {language.native !== language.label && (
                <span className="text-outline" lang={language.value}>
                  {language.native}
                </span>
              )}
            </label>
          );
        })}
      </div>
      <span className="text-xs text-outline">
        What the member can switch the app between, from its menu. With one, the
        app is simply in that language.
      </span>
    </fieldset>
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
