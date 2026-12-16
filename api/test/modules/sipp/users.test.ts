import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, signIn } from '../../helpers.js';

const PERSON = {
  email: 'tester@example.com',
  name: 'Tester',
  priv_level: 'user',
  password: 'tester-password-1',
};

describe('users', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup() {
    const { app } = await makeApp();
    close = () => app.close();
    const admin = await signIn(app);
    const created = await admin.send('PUT', 'users', PERSON);
    const person = await signIn(app, PERSON);
    return { admin, created, person };
  }

  it('lets an admin add a person, who can then sign in', async () => {
    const { created, person } = await setup();
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ email: PERSON.email, priv_level: 'user' });
    expect(created.body.data).not.toHaveProperty('password');
    expect(person.user.priv_level).toBe('user');
  });

  it('reports every problem with a new person by field', async () => {
    const { admin } = await setup();
    const res = await admin.send('PUT', 'users', {
      email: PERSON.email,
      name: '',
      priv_level: 'boss',
      password: 'short',
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.data)).toEqual(
      expect.arrayContaining(['name', 'priv_level', 'password']),
    );
    expect(res.body.message).toBe('invalid data');
  });

  it('keeps people out of the team list and other accounts', async () => {
    const { admin, person } = await setup();
    expect((await person.send('GET', 'users')).status).toBe(403);
    expect((await person.send('GET', `users/${admin.user.user_id}`)).status).toBe(403);
    expect((await person.send('GET', `users/${person.user.user_id}`)).status).toBe(200);
  });

  it('asks for the current password before a person changes theirs', async () => {
    const { person } = await setup();
    const me = `users/${person.user.user_id}`;
    const wrong = await person.send('PATCH', me, {
      password: 'new-password-123',
      current_password: 'nope',
    });
    expect(wrong.body.data).toHaveProperty('current_password.rejected');
    const right = await person.send('PATCH', me, {
      password: 'new-password-123',
      current_password: PERSON.password,
    });
    expect(right.status).toBe(200);
  });

  it('stops a person making themselves admin', async () => {
    const { person } = await setup();
    expect(
      (await person.send('PATCH', `users/${person.user.user_id}`, { priv_level: 'admin' })).status,
    ).toBe(403);
  });

  it('keeps at least one admin and never removes the person asking', async () => {
    const { admin, created } = await setup();
    const self = `users/${admin.user.user_id}`;
    expect((await admin.send('PATCH', self, { priv_level: 'user' })).body.data).toHaveProperty(
      'priv_level.rejected',
    );
    expect((await admin.send('DELETE', self)).body.data).toHaveProperty('user_id.rejected');
    const removed = await admin.send('DELETE', `users/${created.body.data.id}`);
    expect(removed.status).toBe(200);
    expect(removed.body.data.email).toBe(PERSON.email);
  });

  it('answers 404 for an id that is not a user, and for a malformed one', async () => {
    const { admin } = await setup();
    expect((await admin.send('GET', `users/${'a'.repeat(32)}`)).body.message).toBe(
      'bad identifier',
    );
    expect((await admin.send('GET', 'users/nope')).status).toBe(404);
  });
});
