import type { CallQuality, Grade, QualityCall, RunQuality, Stream } from './types.js';

/** Under 3.6 people notice; under 3.1 most complain. The same lines the portal uses for its words. */
export const POOR = 3.6;
const grade = (mos: number): Grade =>
  mos >= 4 ? 'good' : mos >= POOR ? 'fair' : mos >= 3.1 ? 'poor' : 'bad';

const round = (v: number, places = 2) => Math.round(v * 10 ** places) / 10 ** places;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const audio = (q: CallQuality) =>
  [q.caller_to_callee, q.callee_to_caller].filter((s) => s.packets > 0);

/** The worse of the two directions that carried audio. */
export function worst(q: CallQuality): number | null {
  const scores = audio(q)
    .map((s) => s.mos)
    .filter((m): m is number => m !== null);
  return scores.length ? Math.min(...scores) : null;
}

const lossPct = (s: Stream) => (s.packets + s.lost > 0 ? (100 * s.lost) / (s.packets + s.lost) : 0);

export function summarise(calls: CallQuality[]): RunQuality {
  const scores = calls.map(worst).filter((m): m is number => m !== null);
  const streams = calls.flatMap(audio);
  const sent = streams.reduce((n, s) => n + s.packets + s.lost, 0);
  const lost = streams.reduce((n, s) => n + s.lost, 0);
  const avg = mean(scores);
  const jitter = mean(streams.map((s) => s.jitter_avg_ms).filter((j): j is number => j !== null));
  const grades = { good: 0, fair: 0, poor: 0, bad: 0 };
  for (const m of scores) grades[grade(m)] += 1;
  return {
    captured: calls.length,
    with_audio: scores.length,
    mos_avg: avg === null ? null : round(avg),
    mos_min: scores.length ? scores.reduce((a, b) => Math.min(a, b)) : null,
    poor: scores.filter((m) => m < POOR).length,
    loss_pct: sent ? round((100 * lost) / sent) : null,
    jitter_avg_ms: jitter === null ? null : round(jitter, 1),
    grades,
  };
}

const brief = (s: Stream) => ({
  mos: s.packets > 0 ? s.mos : null,
  loss_pct: s.packets > 0 ? round(lossPct(s)) : null,
  jitter_avg_ms: s.packets > 0 ? s.jitter_avg_ms : null,
});

/** One row of a run's quality list: the call as Ladder knows it, with its scores. */
export function qualityCall(
  call: { id: string; call_id: string; started: string },
  q: CallQuality,
): QualityCall {
  return {
    id: call.id,
    call_id: call.call_id,
    started: call.started,
    mos: worst(q),
    caller_to_callee: brief(q.caller_to_callee),
    callee_to_caller: brief(q.callee_to_caller),
    last_code: q.last_code,
    connected_s: q.connected_s,
  };
}
