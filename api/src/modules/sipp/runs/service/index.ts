import { ApiError, toIso } from '../../../../core/api.js';
import type { RunRepository } from '../repository.js';
import { LIVE } from '../types.js';
import { createResults } from './results.js';
import { rejected, startRun, type StartDeps } from './start.js';

/** Runs: start SIPp for a scenario, watch it, stop it, and read what happened. */
export function createRunService(deps: StartDeps) {
  const { repo, engine } = deps;
  const results = createResults(engine);
  const find = (id: string) => {
    const r = repo.get(id);
    if (!r) throw new ApiError(404, 'bad identifier', { run_id: id });
    return r;
  };
  const stopOne = (id: string) => engine.stop(id) && (repo.setStatus(id, 'stopping'), true);

  return {
    list: (o: Parameters<RunRepository['list']>[0]) => repo.list(o),
    get: (id: string) => results.detail(find(id)),
    start: (userId: string, data: Record<string, unknown>) => startRun(deps, userId, data),

    stop(id: string) {
      const run = find(id);
      if (!LIVE.includes(run.status) || !stopOne(id)) throw rejected('This run has already ended');
      return { ...run, status: 'stopping' as const };
    },
    stopAll: () => ({ stopping: repo.live().filter((r) => stopOne(r.id)).length }),

    calls: (id: string, from: number, size: number) => (find(id), results.calls(id, from, size)),
    call: (id: string, callKey: string) => (find(id), results.call(id, callKey)),
    logs: (id: string) => (find(id), results.logs(id)),

    /** After a restart nothing is still running: mark what was live as interrupted. */
    recover() {
      const error = 'The service restarted during this run';
      for (const r of repo.live()) {
        if (!engine.isLive(r.id))
          repo.finish(r.id, {
            status: 'interrupted',
            ended: toIso(new Date()),
            exit_code: null,
            error,
          });
      }
    },
  };
}

export type RunService = ReturnType<typeof createRunService>;
