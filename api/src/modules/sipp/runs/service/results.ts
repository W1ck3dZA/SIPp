import { join } from 'node:path';
import { ApiError } from '../../../../core/api.js';
import type { Engine } from '../engine/index.js';
import { FILES } from '../engine/args.js';
import { createMessageReader } from '../engine/messages.js';
import { readStats, tail } from '../engine/stats.js';
import type { Run } from '../types.js';

/** What a run did, read from the files SIPp wrote in its folder. */
export function createResults(engine: Engine) {
  const messages = createMessageReader();
  const file = (id: string, name: string) => join(engine.dir(id), name);
  const callsOf = (id: string) => messages(file(id, FILES.messages));

  return {
    /** The run with its live statistics, how many calls ended with each final code, and pings answered. */
    detail(run: Run) {
      const { calls, pings } = callsOf(run.id);
      const codes: Record<string, number> = {};
      for (const c of calls.values()) {
        const key = c.summary.final_code === null ? 'none' : String(c.summary.final_code);
        codes[key] = (codes[key] ?? 0) + 1;
      }
      const stats = readStats(file(run.id, FILES.stats)) ?? null;
      const command = engine.command(run);
      return { ...run, stats, codes, call_count: calls.size, pings_answered: pings, command };
    },

    calls(id: string, from: number, size: number) {
      const { calls, order } = callsOf(id);
      return {
        rows: order.slice(from, from + size).map((k) => calls.get(k)!.summary),
        more: order.length > from + size,
      };
    },

    call(id: string, callKey: string) {
      const entry = [...callsOf(id).calls.values()].find((c) => c.summary.id === callKey);
      if (!entry) throw new ApiError(404, 'bad identifier', { call_id: callKey });
      return { ...entry.summary, messages: entry.messages };
    },

    logs(id: string) {
      const read = (name: string) => tail(file(id, name), 64 * 1024);
      return {
        output: read(FILES.output),
        errors: read(FILES.errors),
        scenario: read(FILES.scenario),
      };
    },
  };
}
