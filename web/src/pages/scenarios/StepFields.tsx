import { REASONS } from '../../lib/reasons';
import type { Step } from '../../lib/types';
import { Chance, GoTo, Wait } from './StepFlow';
import { Box, Check, Code, Headers, Jump, MethodSelect, type Ctx } from './StepParts';

type Of<T extends Step['type']> = Extract<Step, { type: T }>;
type P<T extends Step['type']> = Ctx & { step: Of<T>; onChange: (s: Step) => void };

/** The fields of one step, by type. Errors from the last save show under the field they belong to. */
export function StepFields(p: Ctx & { step: Step; onChange: (s: Step) => void }) {
  const s = p.step;
  switch (s.type) {
    case 'send_request':
      return <SendRequest {...p} step={s} />;
    case 'send_response':
      return <SendResponse {...p} step={s} />;
    case 'expect_request':
      return <ExpectRequest {...p} step={s} />;
    case 'expect_response':
      return <ExpectResponse {...p} step={s} />;
    case 'pause':
      return <Pause {...p} step={s} />;
    case 'play_audio':
      return <PlayAudio {...p} step={s} />;
    case 'chance':
      return <Chance {...p} step={s} />;
    case 'go_to':
      return <GoTo {...p} step={s} />;
    case 'label':
      return <Label {...p} step={s} />;
  }
}

function SendRequest({ step, onChange, ...ctx }: P<'send_request'>) {
  const set = (patch: Partial<Of<'send_request'>>) => onChange({ ...step, ...patch });
  return (
    <div className="sp-sfs">
      <Box label="Method" name="method" ctx={ctx}>
        <MethodSelect value={step.method} set={(method) => set({ method })} />
      </Box>
      <Check label="With SDP" on={step.sdp} set={(sdp) => set({ sdp: sdp || undefined })} />
      {step.method === 'ACK' && (
        <Check
          label="Acknowledges a failure"
          on={step.same_transaction}
          set={(v) => set({ same_transaction: v || undefined })}
        />
      )}
      {step.method !== 'ACK' && step.method !== 'CANCEL' && (
        <Check
          label="With login"
          title="Answers the last 401 or 407 with the run's login (SIP digest)"
          on={step.auth}
          set={(auth) => set({ auth: auth || undefined })}
        />
      )}
      <Headers value={step.headers} set={(headers) => set({ headers })} ctx={ctx} />
    </div>
  );
}

function SendResponse({ step, onChange, ...ctx }: P<'send_response'>) {
  const set = (patch: Partial<Of<'send_response'>>) => onChange({ ...step, ...patch });
  return (
    <div className="sp-sfs">
      <Box label="Code" name="code" ctx={ctx}>
        <Code value={step.code} set={(code) => set({ code })} />
      </Box>
      <Box label="Reason" name="reason" ctx={ctx}>
        <input
          className="txt"
          value={step.reason ?? ''}
          placeholder={REASONS[step.code] ?? ''}
          onChange={(e) => set({ reason: e.target.value || undefined })}
        />
      </Box>
      <Check label="With SDP" on={step.sdp} set={(sdp) => set({ sdp: sdp || undefined })} />
      <Headers value={step.headers} set={(headers) => set({ headers })} ctx={ctx} />
    </div>
  );
}

function ExpectRequest({ step, onChange, ...ctx }: P<'expect_request'>) {
  const set = (patch: Partial<Of<'expect_request'>>) => onChange({ ...step, ...patch });
  return (
    <div className="sp-sfs">
      <Box label="Method" name="method" ctx={ctx}>
        <MethodSelect value={step.method} set={(method) => set({ method })} />
      </Box>
      <Check label="Optional" on={step.optional} set={(v) => set({ optional: v || undefined })} />
      <Jump ctx={ctx} value={step.next} set={(next) => set({ next })} />
      <Wait {...ctx} step={step} onChange={onChange} />
    </div>
  );
}

function ExpectResponse({ step, onChange, ...ctx }: P<'expect_response'>) {
  const set = (patch: Partial<Of<'expect_response'>>) => onChange({ ...step, ...patch });
  return (
    <div className="sp-sfs">
      <Box label="Code" name="code" ctx={ctx}>
        <Code value={step.code} set={(code) => set({ code })} />
      </Box>
      <span className="s sp-reason">{REASONS[step.code] ?? ''}</span>
      <Check label="Optional" on={step.optional} set={(v) => set({ optional: v || undefined })} />
      <Jump ctx={ctx} value={step.next} set={(next) => set({ next })} />
    </div>
  );
}

function Pause({ step, onChange, ...ctx }: P<'pause'>) {
  const num = (v: string) => (v === '' ? undefined : Number(v));
  return (
    <div className="sp-sfs">
      <Box label="Milliseconds" name="ms" ctx={ctx}>
        <input
          className="txt"
          inputMode="numeric"
          value={step.ms}
          onChange={(e) => onChange({ ...step, ms: Number(e.target.value) })}
        />
      </Box>
      <Box label="Up to (random)" name="max_ms" ctx={ctx}>
        <input
          className="txt"
          inputMode="numeric"
          value={step.max_ms ?? ''}
          placeholder="Fixed"
          onChange={(e) => onChange({ ...step, max_ms: num(e.target.value) })}
        />
      </Box>
    </div>
  );
}

function PlayAudio({ step, onChange, ...ctx }: P<'play_audio'>) {
  return (
    <div className="sp-sfs">
      <Box label="Audio" name="media" ctx={ctx} wide>
        <select
          className="txt"
          value={step.media}
          onChange={(e) => onChange({ ...step, media: e.target.value })}
        >
          {!ctx.media.includes(step.media) && (
            <option value={step.media}>{step.media || 'Choose audio'}</option>
          )}
          {ctx.media.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </Box>
      <Check
        label="Loop"
        title="Play the audio again and again until the call ends"
        on={step.loop}
        set={(loop) => onChange({ ...step, loop: loop || undefined })}
      />
    </div>
  );
}

function Label({ step, onChange, ...ctx }: P<'label'>) {
  return (
    <div className="sp-sfs">
      <Box label="Name" name="id" ctx={ctx}>
        <input
          className="txt"
          value={step.id}
          onChange={(e) => onChange({ ...step, id: e.target.value })}
          spellCheck={false}
        />
      </Box>
    </div>
  );
}
