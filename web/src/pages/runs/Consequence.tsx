import type { Role } from '../../lib/types';
import type { RunForm } from './form';
import { useLists } from './LoginFields';

/** Says plainly what pressing Start will do, next to the button: real calls can be billed. */
export function Consequence({ role, form }: { role: Role; form: RunForm }) {
  if (role === 'uas') {
    const forever = Number(form.answer_calls) === 0;
    return (
      <p className="note sp-consequence" role="status">
        Ladder will answer calls on port {form.listen_port || '…'}{' '}
        {forever ? 'until you stop it' : `until it has answered ${form.answer_calls}`} or{' '}
        {form.max_duration_s || '…'} seconds pass. Point the system under test at this machine and
        that port.
      </p>
    );
  }
  return <CallConsequence form={form} />;
}

function CallConsequence({ form }: { form: RunForm }) {
  const list = useLists().data?.find((l) => l.id === form.list_id);
  const calls = Number(form.total_calls) || 0;
  const to = list?.columns.includes('number')
    ? `the numbers in ${list.name}`
    : form.number || 'the number';
  return (
    <p className="confirm sp-consequence" role="status">
      This places {calls === 1 ? '1 real call' : `${calls.toLocaleString('en-GB')} real calls`} to{' '}
      {to} at {form.target_host || 'the host'}. If that host routes to a carrier or a public number,
      the calls can be billed.
    </p>
  );
}
