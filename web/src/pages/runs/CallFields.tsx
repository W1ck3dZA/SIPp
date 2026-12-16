import { Field } from '../../components/Field';
import type { ApiFailure } from '../../lib/api';
import type { Limits } from '../../lib/types';
import type { RunForm, SetField } from './form';

type Props = { form: RunForm; set: SetField; error: ApiFailure | null; limits?: Limits };

export function TransportField({ form, set, error }: Props) {
  return (
    <Field label="Transport" name="transport" error={error}>
      <select
        className="txt"
        value={form.transport}
        onChange={(e) => set('transport', e.target.value)}
      >
        <option value="udp">UDP</option>
        <option value="tcp">TCP</option>
        <option value="tls">TLS</option>
      </select>
    </Field>
  );
}

/** Who to call, and as whom. */
export function CallTarget(p: Props) {
  const { form, set, error } = p;
  return (
    <div className="sp-fields">
      <Field
        label="Host"
        name="target_host"
        error={error}
        hint="A host name or IP address, without sip: or a port"
      >
        <input
          className="txt"
          value={form.target_host}
          onChange={(e) => set('target_host', e.target.value)}
          placeholder="pbx.lab.example"
          spellCheck={false}
        />
      </Field>
      <Field label="Port" name="target_port" error={error}>
        <input
          className="txt"
          inputMode="numeric"
          value={form.target_port}
          onChange={(e) => set('target_port', e.target.value)}
        />
      </Field>
      <TransportField {...p} />
      <Field
        label="Number to call"
        name="number"
        error={error}
        hint="Leave empty when a list gives each call its number"
      >
        <input
          className="txt"
          inputMode="tel"
          value={form.number}
          onChange={(e) => set('number', e.target.value)}
          placeholder="27820000001"
        />
      </Field>
      <Field
        label="Caller"
        name="caller"
        error={error}
        optional
        hint="Shown as the calling number. Empty uses the login's username, or ladder"
      >
        <input
          className="txt"
          inputMode="tel"
          value={form.caller}
          onChange={(e) => set('caller', e.target.value)}
        />
      </Field>
    </div>
  );
}

/** How many calls, how fast, and for how long. */
export function CallLoad({ form, set, error, limits }: Props) {
  return (
    <div className="sp-fields">
      <Field
        label="Calls a second"
        name="rate"
        error={error}
        hint={limits && `Up to ${limits.max_rate}. Below 1 spaces the calls out`}
      >
        <input
          className="txt"
          inputMode="decimal"
          value={form.rate}
          onChange={(e) => set('rate', e.target.value)}
        />
      </Field>
      <Field
        label="Total calls"
        name="total_calls"
        error={error}
        hint={limits && `Up to ${limits.max_calls.toLocaleString('en-GB')}`}
      >
        <input
          className="txt"
          inputMode="numeric"
          value={form.total_calls}
          onChange={(e) => set('total_calls', e.target.value)}
        />
      </Field>
      <Field
        label="At the same time"
        name="max_concurrent"
        error={error}
        hint={limits && `Up to ${limits.max_concurrent}`}
      >
        <input
          className="txt"
          inputMode="numeric"
          value={form.max_concurrent}
          onChange={(e) => set('max_concurrent', e.target.value)}
        />
      </Field>
      <Field
        label="Stop after (seconds)"
        name="max_duration_s"
        error={error}
        hint="The run ends at this point, even with calls going"
      >
        <input
          className="txt"
          inputMode="numeric"
          value={form.max_duration_s}
          onChange={(e) => set('max_duration_s', e.target.value)}
        />
      </Field>
    </div>
  );
}

/** Where an answering run listens, and when it stops. */
export function AnswerFields(p: Props) {
  const { form, set, error, limits } = p;
  return (
    <div className="sp-fields">
      <Field
        label="Listen on port"
        name="listen_port"
        error={error}
        hint={
          limits &&
          `Any port from 1024, except ${limits.sip_port_base} to ${limits.sip_port_base + limits.max_parallel_runs - 1}`
        }
      >
        <input
          className="txt"
          inputMode="numeric"
          value={form.listen_port}
          onChange={(e) => set('listen_port', e.target.value)}
        />
      </Field>
      <TransportField {...p} />
      <Field
        label="Calls to answer"
        name="total_calls"
        error={error}
        hint="0 answers until you stop it"
      >
        <input
          className="txt"
          inputMode="numeric"
          value={form.answer_calls}
          onChange={(e) => set('answer_calls', e.target.value)}
        />
      </Field>
      <Field label="Stop after (seconds)" name="max_duration_s" error={error}>
        <input
          className="txt"
          inputMode="numeric"
          value={form.max_duration_s}
          onChange={(e) => set('max_duration_s', e.target.value)}
        />
      </Field>
    </div>
  );
}
