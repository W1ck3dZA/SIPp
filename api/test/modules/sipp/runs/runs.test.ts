import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, signIn } from '../../../helpers.js';

const FIXTURES = join(import.meta.dirname, '../../../fixtures');
const PING = {
  name: 'Ping',
  role: 'uac',
  steps: [
    { type: 'send_request', method: 'OPTIONS' },
    { type: 'expect_response', code: 200 },
  ],
};
const ANSWER = {
  name: 'Busy',
  role: 'uas',
  steps: [
    { type: 'expect_request', method: 'INVITE' },
    { type: 'send_response', code: 486 },
    { type: 'expect_request', method: 'ACK' },
  ],
};
const CALL = { target_host: 'pbx.example.com', number: '27820000001', total_calls: 3 };

describe('runs', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup() {
    const made = await makeApp();
    close = () => made.app.close();
    const me = await signIn(made.app);
    const ping = (await me.send('PUT', 'scenarios', PING)).body.data.id as string;
    const busy = (await me.send('PUT', 'scenarios', ANSWER)).body.data.id as string;
    return { ...made, me, ping, busy };
  }

  it('starts a calling run with the compiled scenario and records who started it', async () => {
    const { me, ping, fake } = await setup();
    const res = await me.send('PUT', 'runs', { scenario_id: ping, settings: CALL });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'running',
      role: 'uac',
      slot: 0,
      user_name: 'admin',
      settings: { target_port: 5060, rate: 1, caller: 'ladder' },
    });
    expect(fake.live.get(res.body.data.id)?.xml).toContain('OPTIONS sip:');
  });

  it('holds settings to the limits', async () => {
    const { me, ping, config } = await setup();
    const res = await me.send('PUT', 'runs', {
      scenario_id: ping,
      settings: {
        target_host: 'sip:bad host',
        number: '',
        rate: 500,
        total_calls: config.limits.max_calls + 1,
      },
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.data).sort()).toEqual(['rate', 'target_host', 'total_calls']);
    const noNumber = await me.send('PUT', 'runs', {
      scenario_id: ping,
      settings: { ...CALL, number: '' },
    });
    expect(noNumber.status).toBe(400);
    expect(Object.keys(noNumber.body.data)).toEqual(['number']);
  });

  it('keeps answering ports apart from calling slots and from each other', async () => {
    const { me, busy, config } = await setup();
    const reserved = await me.send('PUT', 'runs', {
      scenario_id: busy,
      settings: { listen_port: config.sipPortBase },
    });
    expect(reserved.body.data).toHaveProperty('listen_port.rejected');
    expect(
      (await me.send('PUT', 'runs', { scenario_id: busy, settings: { listen_port: 5110 } })).status,
    ).toBe(201);
    const clash = await me.send('PUT', 'runs', {
      scenario_id: busy,
      settings: { listen_port: 5110 },
    });
    expect(clash.body.data).toHaveProperty('listen_port.unique');
  });

  it('gives each live run its own slot', async () => {
    const { me, ping } = await setup();
    const slots = [];
    for (let i = 0; i < 3; i += 1)
      slots.push(
        (await me.send('PUT', 'runs', { scenario_id: ping, settings: CALL })).body.data.slot,
      );
    expect(slots).toEqual([0, 1, 2]);
  });

  it('stops a run, then records how SIPp ended', async () => {
    const { me, ping, fake } = await setup();
    const id = (await me.send('PUT', 'runs', { scenario_id: ping, settings: CALL })).body.data.id;
    const stop = await me.send('PUT', `runs/${id}/stops`);
    expect(stop.status).toBe(202);
    expect(stop.body.data.status).toBe('stopping');
    fake.exit(id, { status: 'stopped', exit_code: 97, error: null });
    const run = await me.send('GET', `runs/${id}`);
    expect(run.body.data).toMatchObject({ status: 'stopped', exit_code: 97 });
    expect(run.body.data.ended).toMatch(/Z$/);
    expect((await me.send('PUT', `runs/${id}/stops`)).body.data).toHaveProperty('run.rejected');
  });

  it("reads a run's statistics, calls and SIP ladder from SIPp's files", async () => {
    const { me, ping, fake, dataDir } = await setup();
    const id = (await me.send('PUT', 'runs', { scenario_id: ping, settings: CALL })).body.data.id;
    const dir = join(dataDir, 'runs', id);
    mkdirSync(dir, { recursive: true });
    for (const f of ['messages.log', 'stats.csv']) copyFileSync(join(FIXTURES, f), join(dir, f));
    fake.exit(id, { status: 'passed', exit_code: 0, error: null });

    const run = (await me.send('GET', `runs/${id}`)).body.data;
    expect(run).toMatchObject({
      status: 'passed',
      call_count: 3,
      codes: { 200: 3 },
      stats: { created: 3, successful: 3, failed: 0 },
    });
    expect(run).not.toHaveProperty('command');
    const calls = await me.send('GET', `runs/${id}/calls?page_size=2`);
    expect(calls.body.data).toHaveLength(2);
    expect(calls.body.next_start_key).toBeTruthy();
    const rest = await me.send('GET', `runs/${id}/calls?start_key=${calls.body.next_start_key}`);
    expect(rest.body.data).toHaveLength(1);
    const ladder = await me.send('GET', `runs/${id}/calls/${calls.body.data[0].id}`);
    expect(
      ladder.body.data.messages.map((m: { first_line: string }) => m.first_line.split(' ')[0]),
    ).toEqual(['INVITE', 'SIP/2.0', 'SIP/2.0', 'SIP/2.0', 'ACK', 'BYE', 'SIP/2.0']);
  });

  it('lets only admins stop every run at once', async () => {
    const { me, app, ping } = await setup();
    await me.send('PUT', 'runs', { scenario_id: ping, settings: CALL });
    await me.send('PUT', 'users', {
      email: 'u@example.com',
      name: 'U',
      priv_level: 'user',
      password: 'user-password-1',
    });
    const person = await signIn(app, { email: 'u@example.com', password: 'user-password-1' });
    expect((await person.send('PUT', 'runs/stops')).status).toBe(403);
    expect((await me.send('PUT', 'runs/stops')).body.data).toEqual({ stopping: 1 });
  });

  it('pages runs newest first and filters by status', async () => {
    const { me, ping, fake } = await setup();
    const ids: string[] = [];
    for (let i = 0; i < 3; i += 1)
      ids.push((await me.send('PUT', 'runs', { scenario_id: ping, settings: CALL })).body.data.id);
    fake.exit(ids[0]!, { status: 'error', exit_code: 255, error: 'boom' });
    const page = await me.send('GET', 'runs?page_size=2');
    expect(page.body.data).toHaveLength(2);
    const next = await me.send('GET', `runs?page_size=2&start_key=${page.body.next_start_key}`);
    expect([...page.body.data, ...next.body.data].map((r: { id: string }) => r.id).sort()).toEqual(
      [...ids].sort(),
    );
    expect(
      (await me.send('GET', 'runs?filter_status=error')).body.data.map((r: { id: string }) => r.id),
    ).toEqual([ids[0]]);
  });
});
