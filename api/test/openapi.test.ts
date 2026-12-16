import type { RouteOptions } from 'fastify';
import { describe, expect, it } from 'vitest';
import { makeApp, signIn } from './helpers.js';

type Operation = { summary?: string; tags?: string[] };
type Spec = { openapi: string; paths: Record<string, Record<string, Operation>> };

describe('OpenAPI', () => {
  it('documents every /v2 route with a summary and a tag, and nothing that does not exist', async () => {
    const routes: string[] = [];
    const onRoute = (r: RouteOptions) => {
      const methods = [r.method].flat().filter((m) => m !== 'HEAD' && m !== 'OPTIONS');
      if (r.url.startsWith('/v2/') && r.url !== '/v2/sipp/openapi.json' && !r.url.includes('*')) {
        for (const m of methods)
          routes.push(`${m.toLowerCase()} ${r.url.replace(/:(\w+)/g, '{$1}')}`);
      }
    };
    const { app } = await makeApp({ onRoute });
    await app.ready();
    const spec = (await app.inject({ method: 'GET', url: '/v2/sipp/openapi.json' })).json() as Spec;
    expect(spec.openapi).toMatch(/^3\.1/);
    const documented = Object.entries(spec.paths).flatMap(([path, ops]) =>
      Object.keys(ops)
        .filter((k) => k !== 'parameters')
        .map((m) => `${m} ${path}`),
    );
    expect([...new Set(routes)].sort()).toEqual(documented.sort());
    for (const [path, ops] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(ops)) {
        if (method === 'parameters') continue;
        expect(op.summary, `${method} ${path}`).toBeTruthy();
        expect(op.tags?.length, `${method} ${path}`).toBeGreaterThan(0);
      }
    }
    await app.close();
  });

  it('answers unknown paths in the namespace with the standard 404', async () => {
    const { app } = await makeApp();
    const me = await signIn(app);
    const res = await me.send('GET', 'nothing_here');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ status: 'error', error: '404', message: 'bad identifier' });
    await app.close();
  });
});
