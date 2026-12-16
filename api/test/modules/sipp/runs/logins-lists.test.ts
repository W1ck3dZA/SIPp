import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, signIn } from '../../../helpers.js';

const AUTH_CALL = {
  name: 'Auth',
  role: 'uac',
  steps: [
    { type: 'send_request', method: 'INVITE', sdp: true },
    { type: 'expect_response', code: 407 },
    { type: 'send_request', method: 'ACK', same_transaction: true },
    { type: 'send_request', method: 'INVITE', sdp: true, auth: true },
    { type: 'expect_response', code: 200 },
  ],
};
const FIELDS = {
  name: 'Fields',
  role: 'uac',
  mode: 'xml',
  xml: '<scenario name="F"><send><![CDATA[OPTIONS sip:[field0]@[remote_ip] SIP/2.0]]></send></scenario>',
};
const CALL = { target_host: 'pbx.example.com', number: '27820000001', total_calls: 3 };

describe('runs with logins and lists', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup() {
    const made = await makeApp();
    close = () => made.app.close();
    return { ...made, me: await signIn(made.app) };
  }

  it('uses a list one row per call: numbers and logins point at its columns', async () => {
    const { me, fake } = await setup();
    const csv =
      'number,username,password\n27820000001,1001,pw-1001-long\n27820000002,1002,pw-1002-long\n';
    const list = (await me.send('PUT', 'lists', { name: 'Ext', csv })).body.data;
    const auth = (await me.send('PUT', 'scenarios', AUTH_CALL)).body.data.id;
    const res = await me.send('PUT', 'runs', {
      scenario_id: auth,
      settings: { target_host: 'pbx.example.com', list_id: list.id, list_order: 'random' },
    });
    expect(res.status).toBe(201);
    expect(res.body.data.settings).toMatchObject({ list_name: 'Ext', list_rows: 2, number: '' });
    const started = fake.live.get(res.body.data.id)!;
    expect(started.xml).toContain('INVITE sip:[field0]@[domain]');
    expect(started.xml).toContain('[authentication username=[field1] password=[field2]]');
    expect(started.xml).toContain('<sip:[field1]@[local_ip]');
    expect(started.files.inject).toBe(
      'RANDOM\n27820000001;1001;pw-1001-long\n27820000002;1002;pw-1002-long\n',
    );
  });

  it('answers challenges with a saved login, keeping only its name and username on the run', async () => {
    const { me, fake } = await setup();
    const login = { name: 'Ext 1001', username: '1001', password: 'secret-pass-1001' };
    const credential = (await me.send('PUT', 'credentials', login)).body.data.id;
    const auth = (await me.send('PUT', 'scenarios', AUTH_CALL)).body.data.id;
    const res = await me.send('PUT', 'runs', {
      scenario_id: auth,
      settings: { ...CALL, credential_id: credential, domain: 'pbx.example.com' },
    });
    expect(res.status).toBe(201);
    expect(res.body.data.settings).toMatchObject({
      credential_name: 'Ext 1001',
      auth_user: '1001',
      caller: '1001',
    });
    expect(JSON.stringify(res.body)).not.toContain('secret-pass');
    const started = fake.live.get(res.body.data.id)!;
    expect(started.files.password).toBe('secret-pass-1001');
    expect(started.xml).toContain('<sip:[caller]@[domain]>;tag=');
  });

  it('refuses runs that would send empty values', async () => {
    const { me } = await setup();
    const auth = (await me.send('PUT', 'scenarios', AUTH_CALL)).body.data.id;
    const noLogin = await me.send('PUT', 'runs', { scenario_id: auth, settings: CALL });
    expect(noLogin.body.data.credential_id).toHaveProperty('required');
    const fields = (await me.send('PUT', 'scenarios', FIELDS)).body.data.id;
    const noList = await me.send('PUT', 'runs', { scenario_id: fields, settings: CALL });
    expect(noList.body.data.list_id).toHaveProperty('required');
  });
});
