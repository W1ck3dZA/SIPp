import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Loading } from '../../components/Loading';
import { Tabs } from '../../components/Tabs';
import { get } from '../../lib/api';
import { when } from '../../lib/format';
import { useSession } from '../../lib/session';
import { isLive, ROLE_LABEL, RUN_STATUS } from '../../lib/status';
import type { RunDetail } from '../../lib/types';
import { CallsTab } from './CallsTab';
import { LogsTab } from './LogsTab';
import { Overview } from './Overview';
import { QualityTab } from './QualityTab';
import { RunActions } from './RunActions';
import { RunFigures } from './RunFigures';
import { target } from './target';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'calls', label: 'Calls' },
  { id: 'quality', label: 'Quality' },
  { id: 'logs', label: 'Logs' },
];

/** One run: its figures update every second and a half while it is live. */
export function RunPage() {
  const { id = '' } = useParams();
  const { base } = useSession();
  const run = useQuery({
    queryKey: ['run', id],
    queryFn: () => get<RunDetail>(`${base}/runs/${id}`),
    refetchInterval: (q) => (q.state.data && isLive(q.state.data.status) ? 1500 : false),
  });
  if (run.isPending || run.error)
    return <Loading error={run.error} retry={() => void run.refetch()} />;
  return <RunView run={run.data} />;
}

function RunView({ run }: { run: RunDetail }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? 'overview';
  const tabs = TABS.map((t) => (t.id === 'calls' ? { ...t, count: run.call_count } : t)).filter(
    (t) => t.id !== 'quality' || run.quality,
  );
  return (
    <div className="dp">
      <Link className="dp-back" to="/runs" onClick={backIfFromList}>
        <ArrowLeft size={16} aria-hidden="true" /> Runs
      </Link>
      <div className="dp-hd">
        <div className="sp-grow">
          <span className={`dp-status ${RUN_STATUS[run.status].st}`}>
            <i aria-hidden="true" />
            {RUN_STATUS[run.status].label}
          </span>
          <h2 className="dp-title">{run.scenario_name}</h2>
          <p className="dp-sub">
            {ROLE_LABEL[run.role]} · <span className="txt-mono">{target(run)}</span> · started{' '}
            {when(run.created)} by {run.user_name}
          </p>
        </div>
        <RunActions run={run} />
      </div>
      {run.error && (
        <div className="err" role="alert">
          {run.error}
        </div>
      )}
      <RunFigures run={run} />
      <Tabs
        label="Run"
        tabs={tabs}
        value={tab}
        onChange={(t) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })}
      />
      {tab === 'overview' && <Overview run={run} />}
      {tab === 'calls' && <CallsTab run={run} />}
      {tab === 'quality' && run.quality && <QualityTab run={run} />}
      {tab === 'logs' && <LogsTab run={run} />}
    </div>
  );
}

/** Back returns to wherever the person came from, keeping their filters and page. */
function backIfFromList(e: MouseEvent) {
  if (window.history.state?.idx > 0) {
    e.preventDefault();
    window.history.back();
  }
}
