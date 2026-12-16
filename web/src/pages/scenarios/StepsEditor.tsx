import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { ApiFailure } from '../../lib/api';
import type { Step, StepType } from '../../lib/types';
import { StepFields } from './StepFields';
import { blank, move, STEP_LABEL } from './steps';

type Props = {
  steps: Step[];
  onChange: (steps: Step[]) => void;
  error: ApiFailure | null;
  media: string[];
};

/** The steps of a scenario in order: what SIPp sends, waits for, pauses on and plays. */
export function StepsEditor({ steps, onChange, error, media }: Props) {
  const [type, setType] = useState<StepType>('send_request');
  const labels = steps.flatMap((s) => (s.type === 'label' ? [s.id] : []));
  const set = (i: number, s: Step) => onChange(steps.map((old, j) => (j === i ? s : old)));
  const listErr = error?.field('steps');
  return (
    <section className="dp-card">
      <h3 className="dp-h">Steps</h3>
      <p className="s sp-tight">
        Each call runs these from the top. A step marked optional may be skipped; a jump goes to a
        label.
      </p>
      {listErr && (
        <p className="err" role="alert">
          {listErr}
        </p>
      )}
      <ol className="sp-steps">
        {steps.map((s, i) => (
          <li key={i} className={`sp-step${s.type === 'label' ? ' sp-step-label' : ''}`}>
            <span className="sp-step-n" aria-hidden="true">
              {i + 1}
            </span>
            <div className="sp-step-body">
              <span className="sp-step-t">{STEP_LABEL[s.type]}</span>
              <StepFields
                step={s}
                at={`steps.${i}`}
                onChange={(n) => set(i, n)}
                error={error}
                media={media}
                labels={labels}
              />
            </div>
            <StepTools
              i={i}
              count={steps.length}
              name={STEP_LABEL[s.type]}
              onMove={(to) => onChange(move(steps, i, to))}
              onRemove={() => onChange(steps.filter((_, j) => j !== i))}
            />
          </li>
        ))}
      </ol>
      <div className="sp-add">
        <select
          className="txt"
          aria-label="Type of step to add"
          value={type}
          onChange={(e) => setType(e.target.value as StepType)}
        >
          {Object.entries(STEP_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button
          className="pb"
          type="button"
          onClick={() => onChange([...steps, blank(type, media[0], labels[0])])}
          title={`Add a ${STEP_LABEL[type].toLowerCase()} step at the end`}
        >
          <Plus size={16} aria-hidden="true" /> Add
        </button>
      </div>
    </section>
  );
}

/** Move a step up or down, or take it out. Removing a step is undone with Discard until the scenario is saved. */
function StepTools(p: {
  i: number;
  count: number;
  name: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const n = p.i + 1;
  return (
    <div className="sp-step-tools">
      <button
        className="iconbtn"
        type="button"
        disabled={p.i === 0}
        onClick={() => p.onMove(p.i - 1)}
        aria-label={`Move step ${n} up`}
        title="Move up"
      >
        <ArrowUp size={18} aria-hidden="true" />
      </button>
      <button
        className="iconbtn"
        type="button"
        disabled={p.i === p.count - 1}
        onClick={() => p.onMove(p.i + 1)}
        aria-label={`Move step ${n} down`}
        title="Move down"
      >
        <ArrowDown size={18} aria-hidden="true" />
      </button>
      <button
        className="iconbtn"
        type="button"
        onClick={p.onRemove}
        aria-label={`Remove step ${n}, ${p.name}`}
        title="Remove (Discard brings it back until you save)"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
