import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, signIn } from '../../../helpers.js';

const PING = {
  name: 'Ping',
  role: 'uac',
  steps: [
    { type: 'send_request', method: 'OPTIONS' },
    { type: 'expect_response', code: 200 },
  ],
};

describe('scenarios', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup() {
    const { app } = await makeApp();
    close = () => app.close();
    return signIn(app);
  }

  it('creates a steps scenario and shows the XML it compiles to', async () => {
    const me = await setup();
    const res = await me.send('PUT', 'scenarios', PING);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Ping', mode: 'steps', codec: 'pcma' });
    expect(res.body.data.xml).toContain('OPTIONS sip:[service]@[remote_ip]:[remote_port] SIP/2.0');
    const list = await me.send('GET', 'scenarios');
    expect(list.body.data[0]).toMatchObject({ name: 'Ping', step_count: 2 });
    expect(list.body.data[0]).not.toHaveProperty('xml');
  });

  it('reports step problems by position', async () => {
    const me = await setup();
    const res = await me.send('PUT', 'scenarios', {
      name: 'Bad',
      role: 'uac',
      steps: [
        { type: 'send_request', method: 'FETCH' },
        { type: 'expect_response', code: 99, next: 'nowhere' },
        { type: 'dance' },
      ],
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.data)).toEqual(
      expect.arrayContaining(['steps.0.method', 'steps.1.code', 'steps.2.type']),
    );
  });

  it('checks that jumps go to a label that exists', async () => {
    const me = await setup();
    const res = await me.send('PUT', 'scenarios', {
      ...PING,
      steps: [{ type: 'expect_response', code: 200, next: 'end' }],
    });
    expect(res.body.data).toHaveProperty(['steps.0.next', 'not_found']);
  });

  it('refuses to play audio that is not in the library', async () => {
    const me = await setup();
    const res = await me.send('PUT', 'scenarios', {
      ...PING,
      steps: [{ type: 'play_audio', media: 'missing.wav' }],
    });
    expect(res.body.data).toHaveProperty(['steps.0.media', 'not_found']);
  });

  it('accepts hand-written XML and rejects XML that is not well formed', async () => {
    const me = await setup();
    const good = await me.send('PUT', 'scenarios', {
      name: 'Raw',
      role: 'uas',
      mode: 'xml',
      xml: '<scenario name="x"><recv request="INVITE"/></scenario>',
    });
    expect(good.status).toBe(201);
    const bad = await me.send('PUT', 'scenarios', {
      name: 'Raw',
      role: 'uas',
      mode: 'xml',
      xml: '<scenario><recv></scenario>',
    });
    expect(bad.body.data).toHaveProperty('xml.format');
  });

  it('patches, copies, previews and deletes', async () => {
    const me = await setup();
    const id = (await me.send('PUT', 'scenarios', PING)).body.data.id;
    expect((await me.send('PATCH', `scenarios/${id}`, { name: 'Renamed' })).body.data.name).toBe(
      'Renamed',
    );
    const copy = await me.send('PUT', `scenarios/${id}/copies`);
    expect(copy.status).toBe(201);
    expect(copy.body.data.name).toBe('Copy of Renamed');
    const preview = await me.send('PUT', 'scenario_previews', PING);
    expect(preview.body.data.xml).toContain('<recv response="200"');
    expect((await me.send('DELETE', `scenarios/${id}`)).body.data.id).toBe(id);
    expect((await me.send('GET', `scenarios/${id}`)).status).toBe(404);
  });

  it('replaces a whole scenario with POST', async () => {
    const me = await setup();
    const id = (await me.send('PUT', 'scenarios', PING)).body.data.id;
    const res = await me.send('POST', `scenarios/${id}`, {
      ...PING,
      name: 'Ping 2',
      codec: 'pcmu',
    });
    expect(res.body.data).toMatchObject({ id, name: 'Ping 2', codec: 'pcmu' });
  });
});
