import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Loading } from '../../components/Loading';
import { ApiFailure, explain, get, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { PrivLevel, User } from '../../lib/types';
import { HoldButton } from '../../ui/HoldButton';
import { AddPerson } from './AddPerson';
import { cols } from '../../lib/cols';

const COLS = cols({ all: 'minmax(200px, 2fr) 150px 56px', sm: 'minmax(0, 1fr) auto 56px' });

/** Admins only: who can sign in, and who can manage the team and stop every run. */
export function TeamPage() {
  const { base } = useSession();
  const [adding, setAdding] = useState(false);
  const list = useQuery({ queryKey: ['users'], queryFn: () => get<User[]>(`${base}/users`) });
  return (
    <div className="adm">
      <div className="adm-bar">
        <p className="adm-lede sp-grow">
          Admins can add people, change roles and stop every run at once. Everyone can build
          scenarios and start runs.
        </p>
        <button
          className="pb pb-go"
          type="button"
          onClick={() => setAdding(true)}
          title="Add a person"
        >
          <Plus size={18} aria-hidden="true" /> Add
        </button>
      </div>
      {list.isPending || list.error ? (
        <Loading error={list.error} retry={() => void list.refetch()} />
      ) : (
        <People rows={list.data} />
      )}
      <AddPerson open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function People({ rows }: { rows: User[] }) {
  const { base, me } = useSession();
  const qc = useQueryClient();
  const done = () => void qc.invalidateQueries({ queryKey: ['users'] });
  const role = useMutation({
    mutationFn: (u: { id: string; priv_level: PrivLevel }) =>
      send('PATCH', `${base}/users/${u.id}`, { priv_level: u.priv_level }),
    onSettled: done,
  });
  const remove = useMutation({
    mutationFn: (id: string) => send('DELETE', `${base}/users/${id}`),
    onSettled: done,
  });
  const failed = role.error ?? remove.error;
  const why =
    failed instanceof ApiFailure
      ? (failed.field('priv_level') ?? failed.field('user_id') ?? explain(failed))
      : failed && explain(failed);
  return (
    <div className="stack">
      {why && (
        <p className="err" role="alert">
          {why}
        </p>
      )}
      <div className="ledger" style={COLS}>
        <div className="lg-row lg-head">
          <span>Person</span>
          <span>Role</span>
          <span>
            <span className="sr-only">Remove</span>
          </span>
        </div>
        {rows.map((u) => (
          <div className="lg-row lg-item" key={u.id}>
            <div className="lg-main">
              <span className="sp-name">
                {u.name}
                {u.id === me.user_id && ' (you)'}
              </span>
              <span className="lg-sub">{u.email}</span>
            </div>
            <select
              className="txt"
              aria-label={`Role for ${u.name}`}
              value={u.priv_level}
              disabled={u.id === me.user_id}
              onChange={(e) => role.mutate({ id: u.id, priv_level: e.target.value as PrivLevel })}
            >
              <option value="user">Member</option>
              <option value="admin">Admin</option>
            </select>
            {u.id === me.user_id ? (
              <span />
            ) : (
              <span title="Hold to remove">
                <HoldButton
                  iconOnly
                  aria-label={`Hold to remove ${u.name}`}
                  onHold={() => remove.mutate(u.id)}
                />
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="s">
        Removing someone signs them out at once. Their past runs stay, with their name.
      </p>
    </div>
  );
}
