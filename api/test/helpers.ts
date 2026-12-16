import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { RouteOptions } from 'fastify';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { openDb } from '../src/db/index.js';
import type { CdrSource } from '../src/modules/sipp/quality/types.js';
import type { Engine, ExitResult, RunFiles } from '../src/modules/sipp/runs/engine/index.js';
import type { Run } from '../src/modules/sipp/runs/types.js';

export const ADMIN = { email: 'admin@example.com', password: 'admin-password-1' };

/** An engine that runs nothing: tests see what would start and end runs when they choose. */
export function fakeEngine(runsDir: string) {
  const live = new Map<
    string,
    { run: Run; xml: string; files: RunFiles; onExit: (r: ExitResult) => void }
  >();
  const stopped: string[] = [];
  const engine: Engine = {
    dir: (id) => join(runsDir, id),
    isLive: (id) => live.has(id),
    count: () => live.size,
    command: (run) => `sipp slot ${run.slot}`,
    start: (run, files, onExit) => void live.set(run.id, { run, xml: files.xml, files, onExit }),
    stop: (id) => (live.has(id) ? (stopped.push(id), true) : false),
    stopAll: () => live.size,
  };
  const exit = (id: string, result: ExitResult) => {
    const entry = live.get(id);
    live.delete(id);
    entry?.onExit(result);
  };
  return { engine, live, stopped, exit };
}

/** A fresh app on an in-memory database and a temporary data folder, with no seed data. */
export async function makeApp(
  o: {
    engine?: Engine;
    cdrs?: CdrSource;
    env?: Record<string, string>;
    onRoute?: (r: RouteOptions) => void;
  } = {},
) {
  const dataDir = mkdtempSync(join(tmpdir(), 'sipp-api-test-'));
  const config = loadConfig({
    SIPP_API_DATA_DIR: dataDir,
    SIPP_API_SEED_DIR: '',
    SIPP_API_LOG_LEVEL: 'silent',
    SIPP_API_ADMIN_EMAIL: ADMIN.email,
    SIPP_API_ADMIN_PASSWORD: ADMIN.password,
    ...o.env,
  });
  const fake = fakeEngine(join(dataDir, 'runs'));
  const app = await buildApp(config, {
    db: openDb(':memory:'),
    engine: o.engine ?? fake.engine,
    cdrs: o.cdrs,
    onRoute: o.onRoute,
  });
  return { app, fake, dataDir, config };
}

type App = Awaited<ReturnType<typeof makeApp>>['app'];

/** Sign in and return a small client that sends the token and wraps bodies in {"data": ...}. */
export async function signIn(app: App, who: { email: string; password: string } = ADMIN) {
  const res = await app.inject({
    method: 'PUT',
    url: '/v2/user_auth',
    payload: { data: { username: who.email, password: who.password } },
  });
  const body = res.json();
  if (res.statusCode !== 201) throw new Error(`sign-in failed: ${res.body}`);
  const token: string = body.auth_token;
  const base = `/v2/accounts/${body.data.account_id}/sipp`;
  const send = async (
    method: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE',
    url: string,
    data?: unknown,
  ) => {
    const r = await app.inject({
      method,
      url: url.startsWith('/') ? url : `${base}/${url}`,
      headers: { 'x-auth-token': token },
      ...(data !== undefined && { payload: { data } }),
    });
    return { status: r.statusCode, body: r.json() };
  };
  return { token, base, user: body.data, send };
}
