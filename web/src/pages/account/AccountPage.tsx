import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Field } from '../../components/Field';
import { ApiFailure, explain, send } from '../../lib/api';
import { useSession } from '../../lib/session';

const onSubmit = (fn: () => void) => (e: FormEvent) => (e.preventDefault(), fn());

/** Your name and password. */
export function AccountPage() {
  return (
    <div className="adm page-form">
      <NameForm />
      <PasswordForm />
    </div>
  );
}

function Sheet(p: {
  title: string;
  meta: string;
  onSubmit: () => void;
  body: ReactNode;
  foot: ReactNode;
}) {
  return (
    <form className="sheet" onSubmit={onSubmit(p.onSubmit)}>
      <div className="sheet-hd">
        <h2 className="sheet-title sp-sheet-title">{p.title}</h2>
        <span className="sheet-meta">{p.meta}</span>
      </div>
      <div className="sp-sheet-body sp-fields">{p.body}</div>
      <div className="sp-sheet-foot">{p.foot}</div>
    </form>
  );
}

function NameForm() {
  const { me, base } = useSession();
  const qc = useQueryClient();
  const [name, setName] = useState(me.name);
  const save = useMutation({
    mutationFn: () => send('PATCH', `${base}/users/${me.user_id}`, { name }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['me'] }),
  });
  const err = save.error instanceof ApiFailure ? save.error : null;
  const body = (
    <Field label="Name" name="name" error={err} hint="Shown on the runs you start">
      <input className="txt" value={name} onChange={(e) => setName(e.target.value)} />
    </Field>
  );
  const foot = (
    <>
      {save.isSuccess && (
        <span className="s" role="status">
          Saved
        </span>
      )}
      <button className="pb pb-go" disabled={save.isPending || name === me.name}>
        {save.isPending ? 'Saving' : 'Save'}
      </button>
    </>
  );
  return (
    <Sheet
      title="You"
      meta={me.priv_level === 'admin' ? 'Admin' : 'Member'}
      onSubmit={() => save.mutate()}
      body={body}
      foot={foot}
    />
  );
}

/** Changing the password signs you out everywhere, this browser included. */
function PasswordForm() {
  const { me, base, signOut } = useSession();
  const [pw, setPw] = useState({ current_password: '', password: '' });
  const save = useMutation({
    mutationFn: () => send('PATCH', `${base}/users/${me.user_id}`, pw),
    onSuccess: signOut,
  });
  const err = save.error instanceof ApiFailure ? save.error : null;
  const general = save.error && err?.status !== 400 ? explain(save.error) : '';
  const body = (
    <>
      <Field label="Current password" name="current_password" error={err}>
        <input
          className="txt"
          type="password"
          autoComplete="current-password"
          value={pw.current_password}
          onChange={(e) => setPw({ ...pw, current_password: e.target.value })}
        />
      </Field>
      <Field label="New password" name="password" error={err} hint="At least 10 characters">
        <input
          className="txt"
          type="password"
          autoComplete="new-password"
          value={pw.password}
          onChange={(e) => setPw({ ...pw, password: e.target.value })}
        />
      </Field>
    </>
  );
  const foot = (
    <>
      {general && (
        <span className="sp-act-err" role="alert">
          {general}
        </span>
      )}
      <button className="pb pb-go" disabled={save.isPending || !pw.password}>
        {save.isPending ? 'Changing' : 'Change'}
      </button>
    </>
  );
  return (
    <Sheet
      title="Password"
      meta="You sign in again afterwards, on every device"
      onSubmit={() => save.mutate()}
      body={body}
      foot={foot}
    />
  );
}
