import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loading } from '../../components/Loading';
import { get } from '../../lib/api';
import { when } from '../../lib/format';
import { useSession } from '../../lib/session';
import { ROLE_LABEL } from '../../lib/status';
import type { ScenarioSummary } from '../../lib/types';
import { NewScenario } from './NewScenario';
import { cols } from '../../lib/cols';

const COLS = cols({ all: 'minmax(220px, 2fr) 120px 140px 140px', md: 'minmax(0, 1fr) 120px' });

/** Every scenario, filtered by side and searched by name. */
export function ScenariosPage() {
  const { base } = useSession();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const role = params.get('role') ?? '';
  const q = (params.get('q') ?? '').toLowerCase();
  const list = useQuery({
    queryKey: ['scenarios'],
    queryFn: () => get<ScenarioSummary[]>(`${base}/scenarios`),
  });
  const rows = (list.data ?? []).filter(
    (s) => (!role || s.role === role) && (!q || s.name.toLowerCase().includes(q)),
  );
  const set = (k: string, v: string) =>
    setParams((p) => (v ? p.set(k, v) : p.delete(k), p), { replace: true });
  return (
    <div className="adm">
      <div className="adm-bar">
        <input
          className="adm-search"
          type="search"
          placeholder="Search scenarios"
          aria-label="Search scenarios"
          value={params.get('q') ?? ''}
          onChange={(e) => set('q', e.target.value)}
        />
        <select
          className="txt"
          aria-label="Side"
          value={role}
          onChange={(e) => set('role', e.target.value)}
        >
          <option value="">Both sides</option>
          <option value="uac">Calls out</option>
          <option value="uas">Answers</option>
        </select>
        <span className="adm-meta">{list.data && `${rows.length} of ${list.data.length}`}</span>
        <button
          className="pb pb-go"
          type="button"
          onClick={() => setAdding(true)}
          title="Add a scenario"
        >
          <Plus size={18} aria-hidden="true" /> New
        </button>
      </div>
      {list.isPending || list.error ? (
        <Loading error={list.error} retry={() => void list.refetch()} />
      ) : (
        <ScenarioLedger rows={rows} />
      )}
      <NewScenario open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function ScenarioLedger({ rows }: { rows: ScenarioSummary[] }) {
  const go = useNavigate();
  return (
    <div className="ledger" style={COLS}>
      <div className="lg-row lg-head">
        <span>Scenario</span>
        <span>Side</span>
        <span className="lg-hide-md">Built as</span>
        <span className="lg-hide-md">Changed</span>
      </div>
      {rows.length === 0 && <p className="lg-empty">No scenarios match.</p>}
      {rows.map((s) => (
        <div className="lg-row lg-item" key={s.id}>
          <div className="lg-main">
            <button
              className="lg-open sp-wrap"
              type="button"
              onClick={() => go(`/scenarios/${s.id}`)}
              title={s.name}
            >
              {s.name}
            </button>
            {s.description && <span className="lg-sub">{s.description}</span>}
          </div>
          <span>
            <span className={`st-pill ${s.role === 'uac' ? 'st-in' : 'st-mu'}`}>
              {ROLE_LABEL[s.role]}
            </span>
          </span>
          <span className="lg-x lg-hide-md" data-label="Built as">
            {s.mode === 'steps' ? `${s.step_count} steps` : 'XML'}
          </span>
          <span className="lg-x lg-hide-md" data-label="Changed">
            {when(s.updated)}
          </span>
        </div>
      ))}
    </div>
  );
}
