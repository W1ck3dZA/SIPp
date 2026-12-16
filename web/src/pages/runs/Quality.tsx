import { useMutation } from '@tanstack/react-query';
import { Download, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiFailure, download, explain, saveBlob } from '../../lib/api';
import { useSession } from '../../lib/session';
import type { CallQuality, RunQuality, Stream } from '../../lib/types';

/** Under 3.6 people notice; under 3.1 most complain. */
const grade = (mos: number) =>
  mos >= 4
    ? ['st-ok', 'Good']
    : mos >= 3.6
      ? ['st-ok', 'Fair']
      : mos >= 3.1
        ? ['st-wa', 'Poor']
        : ['st-bd', 'Bad'];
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
  const [cls, word] = grade(mos);
  return (
    <span className={`st-pill ${cls}`}>
      {mos.toFixed(1)} {word}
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
          Could not read VoIPmonitor's database. Use Refresh to try again.
        </p>
      ) : (
        <>
          <p className="s sp-tight">
            VoIPmonitor recorded {quality.captured.toLocaleString('en-GB')} of{' '}
            {calls.toLocaleString('en-GB')} calls. {ABOUT_MOS}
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
          Could not read VoIPmonitor's database. Use Refresh to try again.
        </p>
      )}
      {q.status === 'not_captured' && (
        <p className="s sp-tight">
          VoIPmonitor has no record of this call. It writes one a few seconds after the call ends,
          and only for calls that cross this server's network.
        </p>
      )}
      {q.status === 'captured' && <Captured {...p} q={q} />}
    </section>
  );
}

type Captured = Extract<CallQuality, { status: 'captured' }>;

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
      <Files runId={runId} callId={callId} q={q} />
    </>
  );
}

const fileError = (e: Error) =>
  e instanceof ApiFailure && e.status === 503
    ? "Could not read VoIPmonitor's database. Try again in a moment."
    : e instanceof ApiFailure && e.status === 404
      ? 'VoIPmonitor no longer has this file. It keeps recordings for 30 days.'
      : explain(e);

/** The recording plays in the page once fetched; the pcap downloads. Both carry the token, so no plain links. */
function Files({ runId, callId, q }: { runId: string; callId: string; q: Captured }) {
  const { base } = useSession();
  const path = `${base}/runs/${runId}/calls/${callId}`;
  const [audio, setAudio] = useState<string | null>(null);
  useEffect(() => () => void (audio && URL.revokeObjectURL(audio)), [audio]);
  const play = useMutation({
    mutationFn: () => download(`${path}/audio`),
    onSuccess: (blob) => setAudio(URL.createObjectURL(blob)),
  });
  const pcap = useMutation({
    mutationFn: () => download(`${path}/pcap`),
    onSuccess: (blob) => saveBlob(blob, `call-${callId}.pcap`),
  });
  const failed = play.error ?? pcap.error;
  return (
    <div className="stack sp-files">
      {audio && (
        <audio className="sp-audio" controls autoPlay src={audio}>
          <a href={audio} download={`call-${callId}.wav`}>
            Save the recording
          </a>
        </audio>
      )}
      <div className="dp-actions">
        {q.has_audio && !audio && (
          <button
            className="pb"
            type="button"
            onClick={() => play.mutate()}
            disabled={play.isPending}
            title="Play the call's recording: caller on the left, callee on the right"
          >
            <Play size={16} aria-hidden="true" /> {play.isPending ? 'Loading' : 'Play'}
          </button>
        )}
        {q.has_pcap && (
          <button
            className="pb"
            type="button"
            onClick={() => pcap.mutate()}
            disabled={pcap.isPending}
            aria-label="Download pcap"
            title="Download the call's SIP and RTP as one pcap, for Wireshark"
          >
            <Download size={16} aria-hidden="true" /> {pcap.isPending ? 'Fetching' : 'Pcap'}
          </button>
        )}
        {failed && (
          <span className="sp-act-err" role="alert">
            {fileError(failed)}
          </span>
        )}
      </div>
    </div>
  );
}
