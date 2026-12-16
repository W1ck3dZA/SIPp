import type { Config } from '../config/index.js';
import type { Db } from '../db/index.js';
import type { Identity } from '../types/fastify.js';
import type { CdrSource } from './sipp/quality/types.js';
import type { Engine } from './sipp/runs/engine/index.js';

/** What every module receives from the app: the shared token check. */
export type Auth = { check(token: string, accountId?: string): Promise<Identity | null> };

/** Everything the modules need, built once in app.ts. Modules never read process.env themselves. */
export type Deps = { auth: Auth; db: Db; config: Config; engine: Engine; cdrs?: CdrSource };
