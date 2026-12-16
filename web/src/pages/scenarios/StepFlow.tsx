import type { Step } from '../../lib/types';
import { Box, type Ctx } from './StepParts';

type Of<T extends Step['type']> = Extract<Step, { type: T }>;
type P<T extends Step['type']> = Ctx & { step: Of<T>; onChange: (s: Step) => void };

const num = (v: string) => (v === '' ? undefined : Number(v));

/** A label to go to, required: a list of the scenario's labels. */
function LabelSelect(p: {
  ctx: Ctx;
  name: string;
  title: string;
  value?: string;
  set: (v: string) => void;
}) {
  return (
    <Box label={p.title} name={p.name} ctx={p.ctx}>
      <select className="txt" value={p.value ?? ''} onChange={(e) => p.set(e.target.value)}>
        {!p.value && <option value="">Choose a label</option>}
        {p.value && !p.ctx.labels.includes(p.value) && <option>{p.value}</option>}
        {p.ctx.labels.map((l) => (
          <option key={l}>{l}</option>
        ))}
      </select>
    </Box>
  );
}

export function Chance({ step, onChange, ...ctx }: P<'chance'>) {
  return (
    <div className="sp-sfs">
      <Box label="Percent of calls" name="percent" ctx={ctx}>
        <input
          className="txt"
          inputMode="decimal"
          value={Number.isNaN(step.percent) ? '' : step.percent}
          onChange={(e) => onChange({ ...step, percent: Number(e.target.value) })}
        />
      </Box>
      <LabelSelect
        ctx={ctx}
        name="next"
        title="Go to"
        value={step.next}
        set={(next) => onChange({ ...step, next })}
      />
      <span className="s sp-reason">Of the calls that reach this step. The rest carry on.</span>
    </div>
  );
}

export function GoTo({ step, onChange, ...ctx }: P<'go_to'>) {
  return (
    <div className="sp-sfs">
      <LabelSelect
        ctx={ctx}
        name="next"
        title="Label"
        value={step.next}
        set={(next) => onChange({ ...step, next })}
      />
    </div>
  );
}

/** How long a wait for a request lasts, and where the call goes when nothing comes. */
export function Wait({ step, onChange, ...ctx }: P<'expect_request'>) {
  const set = (patch: Partial<Of<'expect_request'>>) => onChange({ ...step, ...patch });
  return (
    <>
      <Box label="Wait up to (ms)" name="wait_ms" ctx={ctx}>
        <input
          className="txt"
          inputMode="numeric"
          value={step.wait_ms ?? ''}
          placeholder="No limit"
          onChange={(e) => set({ wait_ms: num(e.target.value) })}
        />
      </Box>
      {step.wait_ms !== undefined && (
        <>
          <Box label="Or random up to" name="max_wait_ms" ctx={ctx}>
            <input
              className="txt"
              inputMode="numeric"
              value={step.max_wait_ms ?? ''}
              placeholder="Fixed"
              onChange={(e) => set({ max_wait_ms: num(e.target.value) })}
            />
          </Box>
          <Box label="If none, go to" name="on_timeout" ctx={ctx}>
            <select
              className="txt"
              value={step.on_timeout ?? ''}
              onChange={(e) => set({ on_timeout: e.target.value || undefined })}
            >
              <option value="">Fail the call</option>
              {ctx.labels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </Box>
        </>
      )}
    </>
  );
}
