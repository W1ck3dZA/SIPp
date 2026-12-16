import { duration, ms } from '../../lib/format';
import { isLive } from '../../lib/status';
import type { RunDetail } from '../../lib/types';

type Fig = { label: string; value: number | string; sub: string; bad?: boolean };
const n = (v: number) => v.toLocaleString('en-GB');

function made(run: RunDetail): Fig {
  const s = run.stats;
  const planned = run.settings.total_calls > 0 ? run.settings.total_calls : undefined;
  const sub = planned ? `of ${n(planned)}` : s ? `${s.current} in progress` : 'Waiting for SIPp';
  return {
    label: run.role === 'uas' ? 'Calls answered' : 'Calls made',
    value: s?.created ?? 0,
    sub,
  };
}

function passed(run: RunDetail): Fig {
  const s = run.stats;
  if (!s || !s.created) return { label: 'Passed', value: 0, sub: 'No calls yet' };
  return {
    label: 'Passed',
    value: s.successful,
    sub: `${Math.round((s.successful / s.created) * 100)}% of calls`,
  };
}

function failed(run: RunDetail): Fig {
  const s = run.stats;
  const failures = s?.failed ?? 0;
  const sub = s?.retransmissions ? `${n(s.retransmissions)} retransmissions` : 'No retransmissions';
  return { label: 'Failed', value: failures, sub, bad: failures > 0 };
}

function timing(run: RunDetail): Fig {
  const s = run.stats;
  const value = s?.response_time_ms ? ms(s.response_time_ms) : 'None yet';
  const sub = s ? `${isLive(run.status) ? 'Running for' : 'Ran for'} ${duration(s.elapsed_s)}` : '';
  return { label: 'Answered in', value, sub };
}

/** Four figures from SIPp's own statistics: calls made, passed, failed, and how quickly calls were answered. */
export function RunFigures({ run }: { run: RunDetail }) {
  return (
    <div className="dp-kpis" aria-live="polite">
      {[made(run), passed(run), failed(run), timing(run)].map((f) => (
        <Figure key={f.label} {...f} />
      ))}
    </div>
  );
}

function Figure(p: Fig) {
  return (
    <div className="dp-kpi">
      <p className="cap">{p.label}</p>
      <span className={`dp-kpi-n${p.bad ? ' neg' : ''}`}>
        {typeof p.value === 'number' ? n(p.value) : p.value}
      </span>
      <span className="dp-kpi-s">{p.sub}</span>
    </div>
  );
}
