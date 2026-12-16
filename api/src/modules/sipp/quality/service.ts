import { ApiError } from '../../../core/api.js';
import { spoolFiles } from './files.js';
import type { CallQuality, CdrRow, CdrSource, RunQuality } from './types.js';

const DAY = 24 * 3600 * 1000;
const CACHE_MS = 10_000;
/** Below this MOS people start to notice; the usual line for "poor". */
const POOR = 3.6;

type RunTimes = { id: string; created: string; ended: string | null };
type Cached = { at: number; rows: Map<string, CdrRow> };

/** The worse of the two directions that carried audio. */
const worst = (q: CallQuality) => {
  const scores = [q.caller_to_callee.mos, q.callee_to_caller.mos].filter((m) => m !== null);
  return scores.length ? Math.min(...scores) : null;
};

export function summarise(calls: CallQuality[]): RunQuality {
  const scores = calls.map(worst).filter((m): m is number => m !== null);
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  return {
    captured: calls.length,
    with_audio: scores.length,
    mos_avg: avg === null ? null : Math.round(avg * 100) / 100,
    mos_min: scores.length ? Math.min(...scores) : null,
    poor: scores.filter((m) => m < POOR).length,
  };
}

/** Call quality from VoIPmonitor: CDRs matched to a run's calls by Call-ID, and the audio and pcap it kept. */
export function createQualityService(source: CdrSource, spool: string) {
  const files = spoolFiles(spool);
  const cache = new Map<string, Cached>();

  async function rows(run: RunTimes, callIds: string[]) {
    const key = `${run.id}\n${callIds.join('\n')}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;
    const from = new Date(Date.parse(run.created) - DAY);
    const to = new Date((run.ended ? Date.parse(run.ended) : Date.now()) + DAY);
    const found = await source.find(callIds, from, to).catch(() => {
      throw new ApiError(503, 'voipmonitor unavailable');
    });
    const map = new Map(found.map((r) => [r.call_id, r])); // ordered by time: the latest wins
    if (cache.size >= 200) cache.clear(); // short-lived: a page view's worth of lookups
    cache.set(key, { at: Date.now(), rows: map });
    return map;
  }

  const one = async (run: RunTimes, callId: string) => (await rows(run, [callId])).get(callId);

  return {
    async calls(run: RunTimes, callIds: string[]): Promise<Map<string, CallQuality>> {
      const found = await rows(run, callIds);
      return new Map([...found].map(([k, r]) => [k, files.describe(r)]));
    },
    async call(run: RunTimes, callId: string): Promise<CallQuality | null> {
      const r = await one(run, callId);
      return r ? files.describe(r) : null;
    },
    async audio(run: RunTimes, callId: string): Promise<string | null> {
      const r = await one(run, callId);
      return r ? files.audio(r) : null;
    },
    async pcap(run: RunTimes, callId: string): Promise<Buffer | null> {
      const r = await one(run, callId);
      return r ? files.pcap(r) : null;
    },
    close: () => source.close(),
  };
}

export type QualityService = ReturnType<typeof createQualityService>;
