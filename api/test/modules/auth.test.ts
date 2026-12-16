import { afterEach, describe, expect, it } from 'vitest';
import { ensureFirstAdmin } from '../../src/modules/auth/service.js';
import { openDb } from '../../src/db/index.js';
import { ADMIN, makeApp, signIn } from '../helpers.js';

describe('auth', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  it('signs in the first admin from the environment and checks the token', async () => {
    const { app } = await makeApp();
    close = () => app.close();
    const me = await signIn(app);
    expect(me.user).toMatchObject({ priv_level: 'admin' });
    expect(me.token).toMatch(/^\S{20,}$/);
    const check = await me.send('GET', '/v2/token_auth');
    expect(check.status).toBe(200);
    expect(check.body.data.user_id).toBe(me.user.user_id);
  });

  it('refuses to start with no users and no first admin set', () => {
    expect(() => ensureFirstAdmin(openDb(':memory:'), '', '')).toThrow(/SIPP_API_ADMIN_EMAIL/);
  });

  it('rejects a wrong password with the standard 401', async () => {
    const { app } = await makeApp();
    close = () => app.close();
    const res = await app.inject({
      method: 'PUT',
      url: '/v2/user_auth',
      payload: { data: { username: ADMIN.email, password: 'nope-nope-nope' } },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({
      status: 'error',
      error: '401',
      message: 'invalid credentials',
    });
  });

  it('refuses calls without a token, and a token after sign-out', async () => {
    const { app } = await makeApp();
    close = () => app.close();
    const me = await signIn(app);
    expect((await app.inject({ method: 'GET', url: `${me.base}/scenarios` })).statusCode).toBe(401);
    expect((await me.send('DELETE', '/v2/token_auth')).status).toBe(200);
    expect((await me.send('GET', 'scenarios')).status).toBe(401);
  });

  it('refuses a token on another account', async () => {
    const { app } = await makeApp();
    close = () => app.close();
    const me = await signIn(app);
    const other = (await me.send('GET', `/v2/accounts/${'0'.repeat(32)}/sipp/scenarios`)).status;
    expect(other).toBe(401);
  });
});
