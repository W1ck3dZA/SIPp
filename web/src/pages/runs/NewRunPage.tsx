import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Field } from '../../components/Field';
import { Loading } from '../../components/Loading';
import { ApiFailure, explain, get, send } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { Limits, Run, ScenarioSummary } from '../../lib/types';
import { AnswerFields, CallLoad, CallTarget } from './CallFields';
import { Consequence } from './Consequence';
import { LoginFields } from './LoginFields';
import { answerSettings, callSettings, EMPTY, fromRun, type RunForm } from './form';

/** Start a run: pick a scenario, then say where to call (or which port to answer on) and how much. */
export function NewRunPage() {
  const { base } = useSession();
  const [params] = useSearchParams();
  const again = params.get('again');
  const scenarios = useQuery({
    queryKey: ['scenarios'],
    queryFn: () => get<ScenarioSummary[]>(`${base}/scenarios`),
  });
  const limits = useQuery({ queryKey: ['limits'], queryFn: () => get<Limits>(`${base}/limits`) });
  const previous = useQuery({
    queryKey: ['run', again],
    queryFn: () => get<Run>(`${base}/runs/${again}`),
    enabled: Boolean(again),
  });
  if (scenarios.isPending || (again && previous.isPending)) return <Loading />;
  if (scenarios.error)
    return <Loading error={scenarios.error} retry={() => void scenarios.refetch()} />;
  const start = previous.data
    ? { scenario: previous.data.scenario_id, form: fromRun(previous.data) }
    : { scenario: params.get('scenario') ?? '', form: EMPTY };
  return <RunFormPage scenarios={scenarios.data} limits={limits.data} start={start} />;
}

function RunFormPage(p: {
  scenarios: ScenarioSummary[];
  limits?: Limits;
  start: { scenario: string; form: RunForm };
}) {
  const { base } = useSession();
  const go = useNavigate();
  const qc = useQueryClient();
  const [scenarioId, setScenarioId] = useState(p.start.scenario);
  const [form, setForm] = useState(p.start.form);
  const scenario = p.scenarios.find((s) => s.id === scenarioId);
  const start = useMutation({
    mutationFn: () =>
      send<Run>('PUT', `${base}/runs`, {
        scenario_id: scenarioId || undefined,
        settings: scenario?.role === 'uas' ? answerSettings(form) : callSettings(form),
      }),
    onSuccess: (run) => {
      void qc.invalidateQueries({ queryKey: ['runs'] });
      go(`/runs/${run.id}`, { replace: true });
    },
  });
  const error = start.error instanceof ApiFailure ? start.error : null;
  const submit = (e: FormEvent) => (e.preventDefault(), start.mutate());
  const set = (k: keyof RunForm, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const fields = { form, set, error, limits: p.limits };
  return (
    <form className="adm page-form" onSubmit={submit} noValidate>
      <ScenarioSheet
        scenarios={p.scenarios}
        value={scenarioId}
        onChange={setScenarioId}
        error={error}
      />
      {scenario && <RunSections role={scenario.role} fields={fields} />}
      {start.error && (
        <div className="err" role="alert">
          {error?.field('run') ?? explain(start.error)}
        </div>
      )}
      <div className="form-act">
        <button className="pb pb-go" disabled={!scenario || start.isPending}>
          {start.isPending ? 'Starting' : 'Start'}
        </button>
        <Link className="pb" to="/runs">
          Cancel
        </Link>
      </div>
    </form>
  );
}

type Fields = Parameters<typeof CallTarget>[0];

/** Answering runs need a port; calling runs need a target and how many calls. Then what Start will do. */
function RunSections({ role, fields }: { role: 'uac' | 'uas'; fields: Fields }) {
  if (role === 'uas') {
    return (
      <>
        <Sheet title="Answering" meta="SIPp listens on the lab machine's own address">
          <AnswerFields {...fields} />
        </Sheet>
        <Consequence role={role} form={fields.form} />
      </>
    );
  }
  return (
    <>
      <Sheet title="Who to call" meta="Any host the lab can reach">
        <CallTarget {...fields} />
      </Sheet>
      <Sheet title="Login and list" meta="For PBXs that ask for a password, and a value per call">
        <LoginFields {...fields} />
      </Sheet>
      <Sheet title="How many" meta="Held to the limits set for this lab">
        <CallLoad {...fields} />
      </Sheet>
      <Consequence role={role} form={fields.form} />
    </>
  );
}

function Sheet(p: { title: string; meta: string; children: ReactNode }) {
  return (
    <section className="sheet">
      <div className="sheet-hd">
        <h2 className="sheet-title sp-sheet-title">{p.title}</h2>
        <span className="sheet-meta">{p.meta}</span>
      </div>
      <div className="sp-sheet-body">{p.children}</div>
    </section>
  );
}

function ScenarioSheet(p: {
  scenarios: ScenarioSummary[];
  value: string;
  onChange: (id: string) => void;
  error: ApiFailure | null;
}) {
  const group = (role: 'uac' | 'uas') =>
    p.scenarios
      .filter((s) => s.role === role)
      .map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ));
  return (
    <Sheet title="Scenario" meta="What each call does, step by step">
      <Field
        label="Scenario"
        name="scenario_id"
        error={p.error}
        hint={
          <Link to="/scenarios" className="field-link">
            Build or change scenarios
          </Link>
        }
      >
        <select
          className="txt"
          value={p.value}
          onChange={(e) => p.onChange(e.target.value)}
          autoFocus
        >
          <option value="">Choose a scenario</option>
          <optgroup label="Calls out">{group('uac')}</optgroup>
          <optgroup label="Answers calls">{group('uas')}</optgroup>
        </select>
      </Field>
    </Sheet>
  );
}
