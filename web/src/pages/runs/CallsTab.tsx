import { useSearchParams } from 'react-router-dom';
import { Loading } from '../../components/Loading';
import { Pager } from '../../components/Pager';
import { timeOfDay } from '../../lib/format';
import { REASONS } from '../../lib/reasons';
import { useSession } from '../../lib/session';
import { isLive } from '../../lib/status';
import type { CallSummary, RunDetail } from '../../lib/types';
import { usePaged } from '../../lib/usePaged';
import { Ladder } from './Ladder';
import { cols } from '../../lib/cols';

const OUTCOME = { answered: 'st-ok', failed: 'st-bd', no_answer: 'st-wa' } as const;
const COLS = cols({ all: 'minmax(0, 1fr) 168px', sm: 'minmax(0, 1fr) auto' });

/** Every call SIPp logged, and the SIP messages of the one chosen (kept in ?call= so it survives a reload). */
export function CallsTab({ run }: { run: RunDetail }) {
  const { base } = useSession();
  const [params, setParams] = useSearchParams();
  const chosen = params.get('call');
  const list = usePaged<CallSummary>(['calls', run.id], `${base}/runs/${run.id}/calls`, {
    refetchInterval: isLive(run.status) ? 2000 : undefined,
  });
  const pick = (id: string) => setParams({ tab: 'calls', call: id }, { replace: true });
  if (list.isPending || list.error)
    return <Loading error={list.error} retry={() => void list.refetch()} />;
  return (
    <div className="dp-split">
      <div className="stack">
        <div className="ledger" style={COLS}>
          {list.rows.length === 0 && <p className="lg-empty">No calls logged yet.</p>}
          {list.rows.map((c) => (
            <CallRow key={c.id} call={c} on={c.id === chosen} onPick={() => pick(c.id)} />
          ))}
        </div>
        <Pager {...list} />
      </div>
      {chosen ? (
        <Ladder runId={run.id} callId={chosen} />
      ) : (
        <section className="dp-card">
          <p className="s sp-tight">Choose a call to see its SIP messages.</p>
        </section>
      )}
    </div>
  );
}

function CallRow({ call, on, onPick }: { call: CallSummary; on: boolean; onPick: () => void }) {
  const code = call.final_code;
  return (
    <div className={`lg-row lg-item${on ? ' sp-on' : ''}`}>
      <div className="lg-main">
        <button
          className="lg-open"
          type="button"
          onClick={onPick}
          aria-current={on ? 'true' : undefined}
        >
          {call.from || 'unknown'} to {call.to || 'unknown'}
        </button>
        <span className="lg-sub">
          {call.method} at {timeOfDay(call.started)} · {call.message_count} messages
        </span>
      </div>
      <span>
        <span className={`st-pill ${OUTCOME[call.outcome]}`}>
          {code ? `${code} ${REASONS[code] ?? ''}`.trim() : 'No answer'}
        </span>
      </span>
    </div>
  );
}
