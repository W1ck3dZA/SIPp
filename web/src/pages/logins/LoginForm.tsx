import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ModalForm } from '../../components/Modal';
import { FormError, ModalField } from '../../components/ModalField';
import { ApiFailure, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Credential } from '../../lib/types';

/** Add a login, or change one: on a change an empty password keeps the saved one. */
type Values = { name: string; username: string; password: string };

/** Add with PUT, or change with PATCH, sending the password only when one was typed. */
function useSave(editing: Credential | undefined, onDone: () => void) {
  const { base } = useSession();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: Values) => {
      if (!editing) return send('PUT', `${base}/credentials`, v);
      const { password, ...rest } = v;
      return send('PATCH', `${base}/credentials/${editing.id}`, password ? v : rest);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['credentials'] });
      onDone();
    },
  });
}

const start = (c?: Credential): Values => ({
  name: c?.name ?? '',
  username: c?.username ?? '',
  password: '',
});

export function LoginForm(p: { open: boolean; onClose: () => void; editing?: Credential }) {
  const [v, setV] = useState<Values>(() => start(p.editing));
  const save = useSave(p.editing, p.onClose);
  const failure = save.error instanceof ApiFailure ? save.error : null;
  const err = (k: keyof Values) => failure?.field(k);
  const set = (k: keyof Values) => (ev: { target: { value: string } }) =>
    setV({ ...v, [k]: ev.target.value });
  const [title, verb] = p.editing ? [`Change ${p.editing.name}`, 'Save'] : ['Add a login', 'Add'];
  return (
    <ModalForm
      title={title}
      body="Runs use it to answer 401 and 407 challenges. The password is kept on the server and never shown again."
      open={p.open}
      onClose={p.onClose}
      onSubmit={() => save.mutate(v)}
      action={
        <button className="btn" disabled={save.isPending}>
          {save.isPending ? 'Saving' : verb}
        </button>
      }
    >
      <ModalField label="Name" error={err('name')}>
        <input className="input" value={v.name} onChange={set('name')} autoFocus />
      </ModalField>
      <ModalField label="Username" error={err('username')}>
        <input
          className="input"
          value={v.username}
          onChange={set('username')}
          autoComplete="off"
          spellCheck={false}
        />
      </ModalField>
      <PasswordField
        value={v.password}
        onChange={set('password')}
        hint={p.editing?.password_hint}
        error={err('password')}
      />
      <FormError error={save.error} />
    </ModalForm>
  );
}

function PasswordField(p: {
  value: string;
  onChange: (ev: { target: { value: string } }) => void;
  hint?: string;
  error?: string;
}) {
  return (
    <ModalField
      label="Password"
      error={p.error}
      hint={p.hint && 'Leave empty to keep the saved password'}
    >
      <input
        className="input"
        type="password"
        autoComplete="new-password"
        value={p.value}
        onChange={p.onChange}
        placeholder={p.hint && `Saved ${p.hint}`}
      />
    </ModalField>
  );
}
