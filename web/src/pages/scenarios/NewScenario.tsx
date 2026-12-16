import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ModalForm } from '../../components/Modal';
import { ApiFailure, explain, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Role, Scenario, Step } from '../../lib/types';

/** A first step for each side, so a new scenario is valid from the start and the editor has something to show. */
const FIRST: Record<Role, Step[]> = {
  uac: [
    { type: 'send_request', method: 'OPTIONS' },
    { type: 'expect_response', code: 200 },
  ],
  uas: [
    { type: 'expect_request', method: 'OPTIONS' },
    { type: 'send_response', code: 200 },
  ],
};

/** Name the scenario and pick a side; the editor opens next. */
export function NewScenario({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { base } = useSession();
  const go = useNavigate();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [role, setRole] = useState<Role>('uac');
  const add = useMutation({
    mutationFn: () =>
      send<Scenario>('PUT', `${base}/scenarios`, {
        name,
        role,
        mode: 'steps',
        codec: 'pcma',
        steps: FIRST[role],
      }),
    onSuccess: (s) => {
      void qc.invalidateQueries({ queryKey: ['scenarios'] });
      go(`/scenarios/${s.id}`);
    },
  });
  const err =
    add.error instanceof ApiFailure ? add.error.field('name') : add.error ? explain(add.error) : '';
  return (
    <ModalForm
      title="New scenario"
      body="Starts as an OPTIONS exchange. Change the steps, or copy a template instead."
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
        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          autoFocus
          aria-invalid={Boolean(err)}
        />
      </label>
      <label className="field">
        <span>Side</span>
        <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="uac">Calls out</option>
          <option value="uas">Answers calls</option>
        </select>
      </label>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
    </ModalForm>
  );
}
