import type { FastifyInstance } from 'fastify';
import { join } from 'node:path';
import { apiStyle, requireAccount, success } from '../../core/api.js';
import { buildSpec, op } from '../../lib/openapi.js';
import { authPaths } from '../auth/docs.js';
import type { Deps } from '../types.js';
import media from './media/index.js';
import { mediaPaths } from './media/docs.js';
import { mediaFiles } from './media/files.js';
import { createMediaRepository } from './media/repository.js';
import { createMediaService } from './media/service.js';
import runs from './runs/index.js';
import { runPaths } from './runs/docs.js';
import { createRunRepository } from './runs/repository.js';
import { createRunService } from './runs/service/index.js';
import scenarios from './scenarios/index.js';
import { scenarioPaths } from './scenarios/docs.js';
import { createScenarioRepository } from './scenarios/repository.js';
import { createScenarioService } from './scenarios/service.js';
import { seed } from './seed.js';
import users from './users/index.js';
import { createUserRepository } from './users/repository.js';
import { userPaths } from './users/docs.js';

export const BASE = '/v2/accounts/:accountId/sipp';
export const SPEC = '/v2/sipp/openapi.json';
const VERSION = '0.1.0';

export const paths = {
  ...authPaths,
  ...userPaths,
  ...scenarioPaths,
  ...mediaPaths,
  ...runPaths,
  '/v2/accounts/{accountId}/sipp/limits': {
    get: op('Read the limits runs must stay within', 'runs'),
  },
};

/** The namespace plugin: applies the API standard once, builds the services, registers each resource. */
export default async function sipp(app: FastifyInstance, deps: Deps): Promise<void> {
  apiStyle(app, [BASE, '/v2/sipp']);
  const mediaService = createMediaService(
    createMediaRepository(deps.db),
    mediaFiles(join(deps.config.dataDir, 'media')),
  );
  const scenarioRepo = createScenarioRepository(deps.db);
  const userRepo = createUserRepository(deps.db);
  const scenarioService = createScenarioService(scenarioRepo, mediaService);
  const runService = createRunService({
    repo: createRunRepository(deps.db),
    engine: deps.engine,
    scenarios: scenarioService,
    limits: deps.config.limits,
    sipPortBase: deps.config.sipPortBase,
    nameOf: (userId) => userRepo.get(userId)?.name,
  });
  runService.recover();
  await seed({
    seedDir: deps.config.seedDir,
    scenarios: scenarioService,
    scenarioRepo,
    media: mediaService,
  });

  const auth = deps.auth;
  app.register(users, { ...deps, base: `${BASE}/users` });
  app.register(scenarios, {
    auth,
    base: `${BASE}/scenarios`,
    previews: `${BASE}/scenario_previews`,
    service: scenarioService,
  });
  app.register(media, { auth, base: `${BASE}/media`, service: mediaService });
  app.register(runs, { auth, base: `${BASE}/runs`, service: runService });
  app.get(`${BASE}/limits`, { preHandler: requireAccount(auth) }, async (req, reply) =>
    success(req, reply, { ...deps.config.limits, sip_port_base: deps.config.sipPortBase }),
  );
  app.get(SPEC, async () => buildSpec(paths, VERSION)); // the raw document, for docs tools
}
