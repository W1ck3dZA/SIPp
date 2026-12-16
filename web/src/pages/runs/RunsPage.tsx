import { Plus } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Loading } from '../../components/Loading';
import { Pager } from '../../components/Pager';
import { StatusPill } from '../../components/StatusPill';
import { when } from '../../lib/format';
import { useSession } from '../../lib/session';
import { isLive, ROLE_LABEL, RUN_STATUS } from '../../lib/status';
import type { Run } from '../../lib/types';
import { usePaged } from '../../lib/usePaged';
import { StopAll } from './StopAll';
import { target } from './target';
import { cols } from '../../lib/cols';

const COLS = cols({
  all: 'minmax(220px, 2fr) minmax(160px, 1.4fr) 120px 130px',
  md: 'minmax(0, 1fr) 130px',
});

export function RunsPage() {
  const { base, isAdmin } = useSession();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const list = usePaged<Run>(['runs'], `${base}/runs${status ? `?filter_status=${status}` : ''}`, {
    refetchInterval: 3000,
  });
  const live = list.rows.some((r) => isLive(r.status));

  return (
    <div className="adm">
      <div className="adm-bar">
        <select
          className="txt"
          aria-label="Status"
          value={status}
          onChange={(e) => setParams(e.target.value ? { status: e.target.value } : {})}
        >
          <option value="">Every status</option>
          {Object.entries(RUN_STATUS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
        <span className="adm-meta">{list.shown}</span>
        {isAdmin && live && <StopAll />}
        <Link className="pb pb-go" to="/runs/new" title="Start a new run">
          <Plus aria-hidden="true" size={18} /> New
        </Link>
      </div>
      {list.isPending ? (
        <Loading />
      ) : list.error ? (
        <Loading error={list.error} retry={() => void list.refetch()} />
      ) : (
        <RunLedger rows={list.rows} filtered={Boolean(status)} />
      )}
      <Pager {...list} />
    </div>
  );
}

function RunLedger({ rows, filtered }: { rows: Run[]; filtered: boolean }) {
  const go = useNavigate();
  return (
    <div className="ledger" style={COLS}>
      <div className="lg-row lg-head">
        <span>Run</span>
        <span className="lg-hide-md">Target</span>
        <span className="lg-hide-md">Started</span>
        <span>Status</span>
      </div>
      {rows.length === 0 && (
        <p className="lg-empty">
          {filtered ? 'No runs with this status.' : 'No runs yet. Start one with New.'}
        </p>
      )}
      {rows.map((r) => (
        <div className={`lg-row lg-item${r.status === 'error' ? ' flag-bad' : ''}`} key={r.id}>
          <div className="lg-main">
            <button
              className="lg-open"
              type="button"
              onClick={() => go(`/runs/${r.id}`)}
              title={r.scenario_name}
            >
              {r.scenario_name}
            </button>
            <span className={`lg-sub${r.error ? ' warn' : ''}`}>
              {r.error ?? `${ROLE_LABEL[r.role]} · ${r.user_name}`}
            </span>
          </div>
          <span className="lg-x lg-hide-md txt-mono sp-ell" data-label="Target">
            {target(r)}
          </span>
          <span className="lg-x lg-hide-md" data-label="Started">
            {when(r.created)}
          </span>
          <span>
            <StatusPill status={r.status} />
          </span>
        </div>
      ))}
    </div>
  );
}
