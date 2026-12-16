import { ApiError, toIso } from '../../../../core/api.js';
import type { QualityService } from '../../quality/index.js';
import type { RunRepository } from '../repository.js';
import { LIVE } from '../types.js';
import { createResults } from './results.js';
import { rejected, startRun, type StartDeps } from './start.js';

const notFound = (data: Record<string, string>): never => {
  throw new ApiError(404, 'bad identifier', data);
};

/** After a restart nothing is still running: mark what was live as interrupted. */
function recover({ repo, engine }: StartDeps) {
  const error = 'The service restarted during this run';
  for (const r of repo.live()) {
    if (engine.isLive(r.id)) continue;
    repo.finish(r.id, { status: 'interrupted', ended: toIso(new Date()), exit_code: null, error });
  }
}

/** Runs: start SIPp for a scenario, watch it, stop it, and read what happened. */
export function createRunService(deps: StartDeps & { quality?: QualityService | null }) {
  const { repo, engine } = deps;
  const quality = deps.quality ?? null;
  const results = createResults(engine, quality);
  const find = (id: string) => repo.get(id) ?? notFound({ run_id: id });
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
    call: (id: string, callKey: string) => results.call(find(id), callKey),
    /** The call's recording, or its SIP and RTP as one pcap; 404 when VoIPmonitor kept none. */
    async capture(id: string, callKey: string, kind: 'audio' | 'pcap') {
      const run = find(id);
      const found = quality && (await quality[kind](run, results.callId(run, callKey)));
      return found || notFound({ call_id: callKey });
    },
    /** The run's quality summary and every recorded call; 404 when call quality is off. */
    quality: (id: string) => results.qualityList(find(id), quality ?? notFound({ run_id: id })),
    /** One call's audio second by second, each way; 404 when there is no RTP for it. */
    async timeline(id: string, callKey: string) {
      const run = find(id);
      const found = quality && (await quality.timeline(run, results.callId(run, callKey)));
      return found || notFound({ call_id: callKey });
    },
    logs: (id: string) => (find(id), results.logs(id)),
    recover: () => recover(deps),
  };
}

export type RunService = ReturnType<typeof createRunService>;
