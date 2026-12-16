import { ApiError } from '../../../core/api.js';
import { spoolFiles } from './files.js';
import type { CallQuality, CdrRow, CdrSource } from './types.js';

const DAY = 24 * 3600 * 1000;
const CACHE_MS = 10_000;

type RunTimes = { id: string; created: string; ended: string | null };
type Cached = { at: number; rows: Map<string, CdrRow> };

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
      throw new ApiError(503, 'recorder unavailable');
    });
    const map = new Map(found.map((r) => [r.call_id, r])); // ordered by time: the latest wins
    if (cache.size >= 200) cache.clear(); // short-lived: a page view's worth of lookups
    cache.set(key, { at: Date.now(), rows: map });
    return map;
  }

  const one = async (run: RunTimes, callId: string) => (await rows(run, [callId])).get(callId);
  /** Something read from the call's files, or null when VoIPmonitor has no record of the call. */
  async function withRow<T>(run: RunTimes, callId: string, read: (r: CdrRow) => T | null) {
    const r = await one(run, callId);
    return r ? read(r) : null;
  }

  return {
    async calls(run: RunTimes, callIds: string[]): Promise<Map<string, CallQuality>> {
      const found = await rows(run, callIds);
      return new Map([...found].map(([k, r]) => [k, files.describe(r)]));
    },
    async call(run: RunTimes, callId: string): Promise<CallQuality | null> {
      const r = await one(run, callId);
      return r ? files.describe(r) : null;
    },
    audio: (run: RunTimes, callId: string) => withRow(run, callId, files.audio),
    pcap: (run: RunTimes, callId: string) => withRow(run, callId, files.pcap),
    timeline: (run: RunTimes, callId: string) => withRow(run, callId, files.timeline),
    close: () => source.close(),
  };
}

export type QualityService = ReturnType<typeof createQualityService>;
