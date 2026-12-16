import type { FastifyInstance } from 'fastify';
import auth from './auth/index.js';
import health from './health/routes.js';
import sipp from './sipp/index.js';
import type { Deps } from './types.js';

/** One line per module. A module is a namespace folder: src/modules/<namespace>/. */
export async function registerModules(app: FastifyInstance, deps: Deps): Promise<void> {
  await app.register(health);
  await app.register(auth, deps);
  await app.register(sipp, deps);
}
