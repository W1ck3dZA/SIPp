import type { Role } from '../../lib/types';
import type { RunForm } from './form';

/** Says plainly what pressing Start will do, next to the button: real calls can be billed. */
export function Consequence({ role, form }: { role: Role; form: RunForm }) {
  if (role === 'uas') {
    const forever = Number(form.answer_calls) === 0;
    return (
      <p className="note sp-consequence" role="status">
        SIPp will answer calls on port {form.listen_port || '…'}{' '}
        {forever ? 'until you stop it' : `until it has answered ${form.answer_calls}`} or{' '}
        {form.max_duration_s || '…'} seconds pass. Point the system under test at this machine and
        that port.
      </p>
    );
  }
  const calls = Number(form.total_calls) || 0;
  return (
    <p className="confirm sp-consequence" role="status">
      This places {calls === 1 ? '1 real call' : `${calls.toLocaleString('en-GB')} real calls`} to{' '}
      {form.number || 'the number'} at {form.target_host || 'the host'}. If that host routes to a
      carrier or a public number, the calls can be billed.
    </p>
  );
}
