import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, signIn } from '../../helpers.js';

const LOGIN = { name: 'Ext 1001', username: '1001', password: 'secret-pass-1001' };

describe('credentials', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup() {
    const made = await makeApp();
    close = () => made.app.close();
    return signIn(made.app);
  }

  it('stores a login and never returns its password', async () => {
    const me = await setup();
    const res = await me.send('PUT', 'credentials', LOGIN);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: 'Ext 1001',
      username: '1001',
      password_hint: '••••1001',
    });
    expect(JSON.stringify(res.body)).not.toContain('secret-pass');
    const list = await me.send('GET', 'credentials');
    expect(JSON.stringify(list.body)).not.toContain('secret-pass');
    expect(list.body.data[0]).not.toHaveProperty('password');
  });

  it('keeps the password when other fields change, and replaces it when one is sent', async () => {
    const me = await setup();
    const id = (await me.send('PUT', 'credentials', LOGIN)).body.data.id;
    const renamed = await me.send('PATCH', `credentials/${id}`, { name: 'Reception' });
    expect(renamed.body.data).toMatchObject({ name: 'Reception', password_hint: '••••1001' });
    const replaced = await me.send('PATCH', `credentials/${id}`, { password: 'short' });
    expect(replaced.body.data.password_hint).toBe('••••');
  });

  it('checks the fields and keeps names unique', async () => {
    const me = await setup();
    const bad = await me.send('PUT', 'credentials', { name: '', username: 'a b', password: '' });
    expect(Object.keys(bad.body.data).sort()).toEqual(['name', 'password', 'username']);
    await me.send('PUT', 'credentials', LOGIN);
    const again = await me.send('PUT', 'credentials', LOGIN);
    expect(again.body.data.name).toHaveProperty('unique');
  });
});
