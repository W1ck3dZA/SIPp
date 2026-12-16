import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Loading } from '../../components/Loading';
import { get } from '../../lib/api';
import { timeOfDay } from '../../lib/format';
import { useSession } from '../../lib/session';
import type { CallDetail, SipMessage } from '../../lib/types';
import { CallQualityCard } from './Quality';

/** One call: its quality when VoIPmonitor caught it, then its SIP ladder in the order SIPp logged it. Each message
 * opens to show its full text. */
export function Ladder({ runId, callId }: { runId: string; callId: string }) {
  const { base } = useSession();
  const call = useQuery({
    queryKey: ['call', runId, callId],
    queryFn: () => get<CallDetail>(`${base}/runs/${runId}/calls/${callId}`),
  });
  if (call.isPending || call.error)
    return (
      <section className="dp-card">
        <Loading error={call.error} />
      </section>
    );
  const c = call.data;
  return (
    <div className="stack">
      <CallQualityCard runId={runId} callId={callId} quality={c.quality} />
      <section className="dp-card sp-ladder" aria-label="SIP messages">
        <h3 className="dp-h">
          {c.from || 'unknown'} to {c.to || 'unknown'}
        </h3>
        <p className="s sp-tight">
          Started {timeOfDay(c.started)}.{' '}
          <span className="txt-mono sp-break">Call-ID {c.call_id}</span>
        </p>
        <div className="sp-ladder-sides" aria-hidden="true">
          <span>Ladder</span>
          <span>Far end</span>
        </div>
        <ol className="sp-msgs">
          {c.messages.map((m, i) => (
            <Message key={i} m={m} />
          ))}
        </ol>
      </section>
    </div>
  );
}

function Message({ m }: { m: SipMessage }) {
  const sent = m.direction === 'sent';
  const Icon = sent ? ArrowRight : ArrowLeft;
  return (
    <li className={`sp-msg ${sent ? 'sp-sent' : 'sp-recv'}`}>
      <details>
        <summary>
          <span className="sp-msg-t">+{m.offset_ms.toLocaleString('en-GB')} ms</span>
          <Icon size={18} aria-hidden="true" className="sp-msg-dir" />
          <span className="sp-msg-l txt-mono">{m.first_line}</span>
          <span className="sr-only">{sent ? 'sent by Ladder' : 'received by Ladder'}</span>
        </summary>
        <pre className="sp-pre txt-mono">{m.text}</pre>
      </details>
    </li>
  );
}
