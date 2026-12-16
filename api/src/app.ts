import Fastify, { type FastifyInstance, type RouteOptions } from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Config } from './config/index.js';
import { newId } from './core/api.js';
import { openDb, type Db } from './db/index.js';
import { ensureFirstAdmin } from './modules/auth/service.js';
import { registerModules } from './modules/index.js';
import { createEngine, type Engine } from './modules/sipp/runs/engine/index.js';
import type { CdrSource } from './modules/sipp/quality/types.js';
import { buildAuth } from './plugins/auth.js';

type Overrides = {
  db?: Db;
  engine?: Engine;
  cdrs?: CdrSource;
  onRoute?: (r: RouteOptions) => void;
};

/** Build the app without listening, so tests can call it with app.inject(). Tests may pass their own db, engine or
 * VoIPmonitor CDRs, and watch routes as they are added. */
export async function buildApp(config: Config, over: Overrides = {}) {
  const app = Fastify({
    logger: { level: config.logLevel },
    genReqId: () => newId(),
    bodyLimit: 30 * 1024 * 1024,
  });
  app.decorateRequest('auth', null);
  if (over.onRoute) app.addHook('onRoute', over.onRoute);
  const db = over.db ?? openDb(config.dataDir);
  ensureFirstAdmin(db, config.adminEmail, config.adminPassword);
  const engine =
    over.engine ??
    createEngine({
      bin: config.sippBin,
      runsDir: resolve(config.dataDir, 'runs'),
      sipIp: config.sipIp,
      sipPortBase: config.sipPortBase,
      mediaPortBase: config.mediaPortBase,
      controlPortBase: config.controlPortBase,
      tlsCert: config.tlsCert,
      tlsKey: config.tlsKey,
    });
  await registerModules(app, { auth: buildAuth(db), db, config, engine, cdrs: over.cdrs });
  serveWeb(app, config.webDir);
  return app;
}

/** The built portal at /, with every unknown non-API path answered by index.html so the router can handle it. */
function serveWeb(app: FastifyInstance, webDir: string) {
  if (!webDir || !existsSync(join(webDir, 'index.html'))) return;
  // Hashed files under /assets never change; everything else (index.html, version.json, the manifest) is checked on
  // every load, so a Home Screen app picks up a new release at once.
  app.register(fastifyStatic, {
    root: resolve(webDir),
    // Look files up on each request, so a rebuilt portal is served without restarting; missing files fall
    // through to the handler below.
    wildcard: true,
    setHeaders: (res, path) =>
      res.header(
        'cache-control',
        /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache',
      ),
  });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/v2/'))
      return reply
        .code(404)
        .send({ status: 'error', error: '404', message: 'bad identifier', data: {} });
    return reply.header('cache-control', 'no-cache').sendFile('index.html');
  });
}
