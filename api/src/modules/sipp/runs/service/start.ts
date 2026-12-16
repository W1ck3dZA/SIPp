import { ApiError, ValidationError, newId, toIso } from '../../../../core/api.js';
import type { Limits } from '../../../../config/index.js';
import type { ScenarioService } from '../../scenarios/service.js';
import type { Engine } from '../engine/index.js';
import type { RunRepository } from '../repository.js';
import { parseAnswer, parseCall } from '../schema.js';
import type { Run, Settings } from '../types.js';

export type StartDeps = {
  repo: RunRepository;
  engine: Engine;
  scenarios: ScenarioService;
  limits: Limits;
  sipPortBase: number;
  /** The display name of the person starting a run, kept on the run so it survives them leaving. */
  nameOf: (userId: string) => string | undefined;
};

export const rejected = (message: string) =>
  new ValidationError({ run: { rejected: { message } } });

/** The lowest slot no live run holds. */
function freeSlot(live: Run[], limits: Limits): number {
  if (live.length >= limits.max_parallel_runs)
    throw rejected(`${live.length} runs are already going. Stop one first.`);
  const used = new Set(live.map((r) => r.slot));
  let slot = 0;
  while (used.has(slot)) slot += 1;
  return slot;
}

/** An answering run may not listen on a port kept for calling runs, or one another run is answering on. */
function checkListenPort(port: number, live: Run[], d: StartDeps): void {
  const first = d.sipPortBase;
  const last = first + d.limits.max_parallel_runs - 1;
  if (port >= first && port <= last) {
    throw new ValidationError({
      listen_port: { rejected: { message: `Ports ${first} to ${last} are kept for calling runs` } },
    });
  }
  const clash = live.find((r) => 'listen_port' in r.settings && r.settings.listen_port === port);
  if (clash)
    throw new ValidationError({
      listen_port: {
        unique: { message: `${clash.scenario_name} is already answering on ${port}` },
      },
    });
}

function readSettings(role: Run['role'], data: Record<string, unknown>, limits: Limits): Settings {
  const raw = (data.settings && typeof data.settings === 'object' ? data.settings : {}) as Record<
    string,
    unknown
  >;
  return role === 'uac' ? parseCall(raw, limits) : parseAnswer(raw, limits);
}

/** Check the request, save the run and start SIPp. The run finishes itself in the database when SIPp exits. */
export function startRun(d: StartDeps, userId: string, data: Record<string, unknown>): Run {
  const userName = d.nameOf(userId);
  if (userName === undefined) throw new ApiError(401);
  if (typeof data.scenario_id !== 'string')
    throw new ValidationError({ scenario_id: { required: { message: 'Choose a scenario' } } });
  const scenario = d.scenarios.get(data.scenario_id);
  const settings = readSettings(scenario.role, data, d.limits);
  const live = d.repo.live();
  if ('listen_port' in settings) checkListenPort(settings.listen_port, live, d);
  const xml = d.scenarios.forRun(scenario);
  const run: Run = {
    id: newId(),
    scenario_id: scenario.id,
    scenario_name: scenario.name,
    role: scenario.role,
    status: 'running',
    settings,
    user_id: userId,
    user_name: userName,
    slot: freeSlot(live, d.limits),
    created: toIso(new Date()),
    ended: null,
    exit_code: null,
    error: null,
  };
  d.repo.insert(run);
  d.engine.start(run, xml, (result) =>
    d.repo.finish(run.id, { ...result, ended: toIso(new Date()) }),
  );
  return run;
}
