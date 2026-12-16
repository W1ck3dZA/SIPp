import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Copy, Play } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loading } from '../../components/Loading';
import { Tabs } from '../../components/Tabs';
import { get, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import { ROLE_LABEL } from '../../lib/status';
import type { Media, Scenario } from '../../lib/types';
import { DetailsTab } from './DetailsTab';
import { SaveBar } from './SaveBar';
import { ScenarioDanger } from './ScenarioDanger';
import { StepsEditor } from './StepsEditor';
import { useDraft, type Draft } from './useDraft';
import { XmlTab } from './XmlTab';

export function ScenarioPage() {
  const { id = '' } = useParams();
  const { base } = useSession();
  const scenario = useQuery({
    queryKey: ['scenario', id],
    queryFn: () => get<Scenario>(`${base}/scenarios/${id}`),
    refetchOnWindowFocus: false,
  });
  if (scenario.isPending || scenario.error)
    return <Loading error={scenario.error} retry={() => void scenario.refetch()} />;
  return <ScenarioEditor key={scenario.data.id} scenario={scenario.data} />;
}

function ScenarioEditor({ scenario }: { scenario: Scenario }) {
  const draft = useDraft(scenario);
  const [params, setParams] = useSearchParams();
  const steps = draft.draft.mode === 'steps';
  const tab = params.get('tab') ?? (steps ? 'steps' : 'xml');
  const tabs = tabsFor(draft);
  return (
    <div className="dp">
      <Link className="dp-back" to="/scenarios">
        <ArrowLeft size={16} aria-hidden="true" /> Scenarios
      </Link>
      <ScenarioHeader scenario={scenario} draft={draft} />
      <Tabs
        label="Scenario"
        tabs={tabs}
        value={tab}
        onChange={(t) => setParams({ tab: t }, { replace: true })}
      />
      {tab === 'steps' && steps && <StepsPanel draft={draft} />}
      {tab === 'xml' && <XmlTab draft={draft} />}
      {tab === 'details' && <DetailsTab draft={draft} />}
      <ScenarioDanger scenario={scenario} />
      <SaveBar draft={draft} />
    </div>
  );
}

/** Steps only while the scenario is built from steps; a count of step problems after a failed save. */
function tabsFor(draft: Draft) {
  const stepErrors = Object.keys(draft.error?.data ?? {}).filter((k) =>
    k.startsWith('steps'),
  ).length;
  const steps =
    draft.draft.mode === 'steps'
      ? [{ id: 'steps', label: 'Steps', count: stepErrors || undefined, warn: true }]
      : [];
  return [...steps, { id: 'xml', label: 'XML' }, { id: 'details', label: 'Details' }];
}

function StepsPanel({ draft }: { draft: Draft }) {
  const { base } = useSession();
  const media = useQuery({ queryKey: ['media'], queryFn: () => get<Media[]>(`${base}/media`) });
  const names = (media.data ?? []).map((m) => m.name);
  return (
    <StepsEditor
      steps={draft.draft.steps}
      onChange={(steps) => draft.change({ steps })}
      error={draft.error}
      media={names}
    />
  );
}

function ScenarioHeader({ scenario, draft }: { scenario: Scenario; draft: Draft }) {
  const { base } = useSession();
  const go = useNavigate();
  const qc = useQueryClient();
  const copy = useMutation({
    mutationFn: () => send<Scenario>('PUT', `${base}/scenarios/${scenario.id}/copies`),
    onSuccess: (s) => (
      void qc.invalidateQueries({ queryKey: ['scenarios'] }),
      go(`/scenarios/${s.id}`)
    ),
  });
  const d = draft.draft;
  return (
    <div className="dp-hd">
      <div className="sp-grow">
        <span className={`dp-status ${d.role === 'uac' ? 'st-in' : 'st-mu'}`}>
          <i aria-hidden="true" />
          {ROLE_LABEL[d.role]}
        </span>
        <h2 className="dp-title">{d.name || 'Untitled'}</h2>
        <p className="dp-sub">
          {d.mode === 'steps' ? `${d.steps.length} steps` : 'Written as XML'} · audio in{' '}
          {d.codec === 'pcma' ? 'A-law (PCMA)' : 'µ-law (PCMU)'}
        </p>
      </div>
      <div className="dp-actions">
        <button
          className="pb"
          type="button"
          onClick={() => copy.mutate()}
          disabled={copy.isPending}
          title="Make a copy to change"
        >
          <Copy size={16} aria-hidden="true" /> Copy
        </button>
        <Link
          className="pb pb-go"
          to={`/runs/new?scenario=${scenario.id}`}
          title={draft.dirty ? 'Runs the saved version' : 'Start a run with this scenario'}
        >
          <Play size={16} aria-hidden="true" /> Run
        </Link>
      </div>
    </div>
  );
}
