import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { Loading } from '../../components/Loading';
import { cols } from '../../lib/cols';
import { explain, get, send } from '../../lib/api';
import { when } from '../../lib/format';
import { useSession } from '../../lib/session';
import type { Credential } from '../../lib/types';
import { HoldButton } from '../../ui/HoldButton';
import { LoginForm } from './LoginForm';

const COLS = cols({
  all: 'minmax(200px, 2fr) 140px 150px 104px',
  md: 'minmax(0, 1fr) 100px 104px',
});

/** SIP digest logins the team shares. A run picks one to answer 401 and 407 challenges. */
export function LoginsPage() {
  const { base } = useSession();
  const [editing, setEditing] = useState<Credential | 'new' | null>(null);
  const list = useQuery({
    queryKey: ['credentials'],
    queryFn: () => get<Credential[]>(`${base}/credentials`),
  });
  return (
    <div className="adm">
      <div className="adm-bar">
        <p className="adm-lede sp-grow">
          Usernames and passwords for PBXs and carriers that challenge calls or registrations.
          Passwords are kept on the server and shown only by their last characters.
        </p>
        <button
          className="pb pb-go"
          type="button"
          onClick={() => setEditing('new')}
          title="Add a login"
        >
          <Plus size={18} aria-hidden="true" /> Add
        </button>
      </div>
      {list.isPending || list.error ? (
        <Loading error={list.error} retry={() => void list.refetch()} />
      ) : (
        <Logins rows={list.data} onEdit={setEditing} />
      )}
      {editing && (
        <LoginForm
          open
          editing={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function Logins({ rows, onEdit }: { rows: Credential[]; onEdit: (c: Credential) => void }) {
  const { base } = useSession();
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (id: string) => send('DELETE', `${base}/credentials/${id}`),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['credentials'] }),
  });
  return (
    <div className="stack">
      {remove.error && (
        <p className="err" role="alert">
          {explain(remove.error)}
        </p>
      )}
      <div className="ledger" style={COLS}>
        <div className="lg-row lg-head">
          <span>Login</span>
          <span>Password</span>
          <span className="lg-hide-md">Changed</span>
          <span>
            <span className="sr-only">Actions</span>
          </span>
        </div>
        {rows.length === 0 && (
          <p className="lg-empty">No logins yet. Add one for each extension or trunk.</p>
        )}
        {rows.map((c) => (
          <div className="lg-row lg-item" key={c.id}>
            <div className="lg-main">
              <span className="sp-name">{c.name}</span>
              <span className="lg-sub txt-mono">{c.username}</span>
            </div>
            <span className="txt-mono">{c.password_hint}</span>
            <span className="lg-x lg-hide-md" data-label="Changed">
              {when(c.updated)}
            </span>
            <span className="sp-row-act">
              <button
                className="pb sp-icon-btn"
                type="button"
                onClick={() => onEdit(c)}
                aria-label={`Change ${c.name}`}
                title={`Change ${c.name}`}
              >
                <Pencil size={16} aria-hidden="true" />
              </button>
              <span title="Hold to delete">
                <HoldButton
                  iconOnly
                  aria-label={`Hold to delete ${c.name}`}
                  onHold={() => remove.mutate(c.id)}
                />
              </span>
            </span>
          </div>
        ))}
      </div>
      <p className="s">
        Deleting a login is for good. Past runs keep its name; running them again needs another
        login.
      </p>
    </div>
  );
}
