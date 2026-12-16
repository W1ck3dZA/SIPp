import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ModalForm } from '../../components/Modal';
import { ApiFailure, explain, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { PrivLevel } from '../../lib/types';

const EMPTY = { name: '', email: '', password: '', priv_level: 'user' as PrivLevel };

/** Add a person with a first password to pass on to them; they change it under My account. */
export function AddPerson({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { base } = useSession();
  const qc = useQueryClient();
  const [v, setV] = useState(EMPTY);
  const add = useMutation({
    mutationFn: () => send('PUT', `${base}/users`, v),
    onSuccess: () => (setV(EMPTY), void qc.invalidateQueries({ queryKey: ['users'] }), onClose()),
  });
  const e = add.error instanceof ApiFailure ? add.error : null;
  const set = (k: keyof typeof EMPTY) => (ev: { target: { value: string } }) =>
    setV({ ...v, [k]: ev.target.value });
  const err = (k: string) => e?.field(k) && <span className="fld-h sp-ferr">{e.field(k)}</span>;
  return (
    <ModalForm
      title="Add a person"
      body="Give them this password yourself; nothing is emailed. They can change it once signed in."
      open={open}
      onClose={onClose}
      onSubmit={() => add.mutate()}
      action={
        <button className="btn" disabled={add.isPending}>
          {add.isPending ? 'Adding' : 'Add'}
        </button>
      }
    >
      <label className="field">
        <span>Name</span>
        <input className="input" value={v.name} onChange={set('name')} autoFocus />
        {err('name')}
      </label>
      <label className="field">
        <span>Email</span>
        <input className="input" type="email" value={v.email} onChange={set('email')} />
        {err('email')}
      </label>
      <label className="field">
        <span>First password</span>
        <input
          className="input"
          type="text"
          autoComplete="off"
          value={v.password}
          onChange={set('password')}
        />
        {err('password')}
      </label>
      <label className="field">
        <span>Role</span>
        <select className="input" value={v.priv_level} onChange={set('priv_level')}>
          <option value="user">Member</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      {add.error && e?.status !== 400 && (
        <p className="err" role="alert">
          {explain(add.error)}
        </p>
      )}
    </ModalForm>
  );
}
