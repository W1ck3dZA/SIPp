import { join } from 'node:path';
import { ApiError } from '../../../../core/api.js';
import type { Engine } from '../engine/index.js';
import { FILES } from '../engine/args.js';
import { createMessageReader, type CallSummary } from '../engine/messages.js';
import { readStats, tail } from '../engine/stats.js';
import {
  callQuality,
  runQuality,
  runQualityList,
  type QualityService,
} from '../../quality/index.js';
import type { Run } from '../types.js';

/** The last 64 KB of SIPp's output, its errors, and the scenario it ran. */
function readLogs(file: (name: string) => string) {
  const read = (name: string) => tail(file(name), 64 * 1024);
  return { output: read(FILES.output), errors: read(FILES.errors), scenario: read(FILES.scenario) };
}

/** How many calls ended with each final code; "none" for calls with no final response. */
function countCodes(calls: CallSummary[]) {
  const codes: Record<string, number> = {};
  for (const c of calls) {
    const key = c.final_code === null ? 'none' : String(c.final_code);
    codes[key] = (codes[key] ?? 0) + 1;
  }
  return codes;
}

/** One page of calls, in the order they were first logged. */
function page(
  parsed: ReturnType<ReturnType<typeof createMessageReader>>,
  from: number,
  size: number,
) {
  const { calls, order } = parsed;
  return {
    rows: order.slice(from, from + size).map((k) => calls.get(k)!.summary),
    more: order.length > from + size,
  };
}

/** What a run did, read from the files SIPp wrote in its folder. */
export function createResults(engine: Engine, quality: QualityService | null) {
  const messages = createMessageReader();
  const file = (id: string, name: string) => join(engine.dir(id), name);
  const callsOf = (id: string) => messages(file(id, FILES.messages));
  const findCall = (id: string, callKey: string) => {
    const entry = [...callsOf(id).calls.values()].find((c) => c.summary.id === callKey);
    if (!entry) throw new ApiError(404, 'bad identifier', { call_id: callKey });
    return entry;
  };

  return {
    /** The run with its live statistics, how many calls ended with each final code, pings answered and quality. */
    async detail(run: Run) {
      const { calls, pings } = callsOf(run.id);
      const summaries = [...calls.values()].map((c) => c.summary);
      const ids = summaries.map((c) => c.call_id);
      return {
        ...run,
        stats: readStats(file(run.id, FILES.stats)) ?? null,
        codes: countCodes(summaries),
        call_count: calls.size,
        pings_answered: pings,
        command: engine.command(run),
        quality: await runQuality(quality, run, ids),
      };
    },

    calls: (id: string, from: number, size: number) => page(callsOf(id), from, size),

    /** One call: its SIP messages, and its quality when VoIPmonitor caught it. */
    async call(run: Run, callKey: string) {
      const entry = findCall(run.id, callKey);
      const q = await callQuality(quality, run, entry.summary.call_id);
      return { ...entry.summary, messages: entry.messages, quality: q };
    },

    /** Every recorded call of the run with its scores, for the quality charts. */
    qualityList: (run: Run, q: QualityService) =>
      runQualityList(
        q,
        run,
        [...callsOf(run.id).calls.values()].map((c) => c.summary),
      ),

    /** The Call-ID behind the API's id for one call. */
    callId: (run: Run, callKey: string) => findCall(run.id, callKey).summary.call_id,

    logs: (id: string) => readLogs((name) => file(id, name)),
  };
}
