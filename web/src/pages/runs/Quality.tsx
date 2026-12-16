import { GRADES, gradeOf } from '../../lib/grade';
import { duration } from '../../lib/format';
import { REASONS } from '../../lib/reasons';
import type { CallQuality, RunQuality, Stream } from '../../lib/types';
import { CallTimeline } from './CallTimeline';
import { Files } from './QualityFiles';

/** Under 3.6 people notice; under 3.1 most complain. */
const CODECS: Record<number, string> = {
  0: 'G.711 µ-law',
  8: 'G.711 A-law',
  9: 'G.722',
  18: 'G.729',
};
const ABOUT_MOS =
  'MOS is the lowest score during the call, from 1 to 4.5, worked out from loss and jitter. Under 3.6 people notice.';

export function Mos({ mos }: { mos: number | null }) {
  if (mos === null) return <span className="s">No audio</span>;
  const g = GRADES[gradeOf(mos)];
  return (
    <span className={`st-pill ${g.st}`}>
      {mos.toFixed(1)} {g.word}
    </span>
  );
}

/** A run's quality in a few numbers. Hidden when VoIPmonitor is not set up. */
export function RunQualityCard({ quality, calls }: { quality: RunQuality | null; calls: number }) {
  if (!quality) return null;
  return (
    <section className="dp-card">
      <h3 className="dp-h">Call quality</h3>
      {quality.status === 'unavailable' ? (
        <p className="s sp-tight" role="status">
          Could not read the call recordings. Use Refresh to try again.
        </p>
      ) : (
        <>
          <p className="s sp-tight">
            Recorded {quality.captured.toLocaleString('en-GB')} of {calls.toLocaleString('en-GB')}{' '}
            calls. {ABOUT_MOS}
          </p>
          <dl className="kv sp-kv sp-kv-wide">
            <dt>Average MOS</dt>
            <dd>{quality.mos_avg === null ? 'No audio' : quality.mos_avg.toFixed(2)}</dd>
            <dt>Lowest MOS</dt>
            <dd>
              <Mos mos={quality.mos_min} />
            </dd>
            <dt>Under 3.6</dt>
            <dd>
              {quality.poor.toLocaleString('en-GB')} of {quality.with_audio.toLocaleString('en-GB')}{' '}
              calls with audio
            </dd>
          </dl>
        </>
      )}
    </section>
  );
}

const pct = (s: Stream) => (s.packets + s.lost > 0 ? (100 * s.lost) / (s.packets + s.lost) : 0);
const ms = (v: number | null) => (v === null ? 'None' : `${v.toLocaleString('en-GB')} ms`);
const ROWS: [string, (s: Stream) => React.ReactNode][] = [
  ['MOS', (s) => <Mos mos={s.mos} />],
  ['Codec', (s) => (s.codec === null ? 'None' : (CODECS[s.codec] ?? `Payload ${s.codec}`))],
  ['Packets', (s) => s.packets.toLocaleString('en-GB')],
  ['Lost', (s) => `${s.lost.toLocaleString('en-GB')} (${pct(s).toFixed(1)}%)`],
  ['Jitter', (s) => `${ms(s.jitter_avg_ms)} average, ${ms(s.jitter_max_ms)} at most`],
];

/** One call's quality each way, its recording and its pcap. Hidden when VoIPmonitor is not set up. */
export function CallQualityCard(p: { runId: string; callId: string; quality: CallQuality | null }) {
  const q = p.quality;
  if (!q) return null;
  return (
    <section className="dp-card" aria-label="Call quality">
      <h3 className="dp-h">Call quality</h3>
      {q.status === 'unavailable' && (
        <p className="s sp-tight" role="status">
          Could not read the call recordings. Use Refresh to try again.
        </p>
      )}
      {q.status === 'not_captured' && (
        <p className="s sp-tight">
          There is no recording of this call. Recordings appear about a minute after a call ends,
          and only for calls that cross this server's network.
        </p>
      )}
      {q.status === 'captured' && <Captured {...p} q={q} />}
    </section>
  );
}

export type Captured = Extract<CallQuality, { status: 'captured' }>;

function Captured({ runId, callId, q }: { runId: string; callId: string; q: Captured }) {
  return (
    <>
      <p className="s sp-tight">{ABOUT_MOS}</p>
      <table className="rtable sp-table">
        <thead>
          <tr>
            <th></th>
            <th>Caller to callee</th>
            <th>Callee to caller</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([label, show]) => (
            <tr key={label}>
              <td className="rt-title">{label}</td>
              <td data-label="Caller to callee">{show(q.caller_to_callee)}</td>
              <td data-label="Callee to caller">{show(q.callee_to_caller)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="kv sp-kv-wide sp-files">
        <dt>Talk time</dt>
        <dd>{q.connected_s === null ? 'Not answered' : duration(Math.round(q.connected_s))}</dd>
        <dt>Last response</dt>
        <dd>
          {q.last_code === null ? 'None' : `${q.last_code} ${REASONS[q.last_code] ?? ''}`.trim()}
        </dd>
      </dl>
      <Files runId={runId} callId={callId} q={q} />
      {q.has_pcap && <CallTimeline runId={runId} callId={callId} />}
    </>
  );
}
