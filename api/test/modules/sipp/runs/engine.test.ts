import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildArgs } from '../../../../src/modules/sipp/runs/engine/args.js';
import {
  createMessageReader,
  opensWith,
  parseLog,
} from '../../../../src/modules/sipp/runs/engine/messages.js';
import { statusOf } from '../../../../src/modules/sipp/runs/engine/process.js';
import { readStats } from '../../../../src/modules/sipp/runs/engine/stats.js';

const FIXTURES = join(import.meta.dirname, '../../../fixtures');
const PORTS = { sip: 15061, media: 20400, control: 8901 };
const call = {
  transport: 'udp' as const,
  target_host: '10.0.0.1',
  target_port: 5060,
  number: '100',
  caller: '200',
  rate: 0.5,
  total_calls: 5,
  max_concurrent: 2,
  max_duration_s: 60,
};

describe('SIPp command line', () => {
  it('stretches the period for less than one call a second', () => {
    const args = buildArgs({ role: 'uac', settings: call }, PORTS, { sipIp: '' });
    expect(args.join(' ')).toContain('-r 1 -rp 2000');
    expect(args[0]).toBe('10.0.0.1:5060');
    expect(args).toContain('-aa');
    expect(args).not.toContain('-i');
    expect(args.join(' ')).toContain(`-mp ${PORTS.media} -max_rtp_port ${PORTS.media + 399}`);
  });

  it('tags Call-IDs with the run, so no two runs share one', () => {
    const run = { role: 'uac' as const, settings: call, id: '0123456789abcdef0123456789abcdef' };
    const args = buildArgs(run, PORTS, { sipIp: '' });
    expect(args.join(' ')).toContain('-cid_str %u-0123456789ab@%s');
    expect(buildArgs({ role: 'uac', settings: call }, PORTS, { sipIp: '' })).not.toContain(
      '-cid_str',
    );
  });

  it('passes the SIP domain, the login and the list, and hides the password unless given', () => {
    const plain = buildArgs({ role: 'uac', settings: call }, PORTS, { sipIp: '' }).join(' ');
    expect(plain).toContain('-key domain 10.0.0.1:5060');
    expect(plain).not.toContain('-au');
    const settings = { ...call, domain: 'pbx.example.com', auth_user: '1001', list_id: 'x' };
    const shown = buildArgs({ role: 'uac', settings }, PORTS, { sipIp: '' }).join(' ');
    expect(shown).toContain('-key domain pbx.example.com');
    expect(shown).toContain('-au 1001 -ap ******** -auth_uri pbx.example.com -inf inject.csv');
    const real = buildArgs({ role: 'uac', settings }, PORTS, { sipIp: '' }, 's3cret-pass');
    expect(real.join(' ')).toContain('-ap s3cret-pass');
  });

  it('answers on the chosen port, pings too, and for ever when total_calls is 0', () => {
    const args = buildArgs(
      {
        role: 'uas',
        settings: { transport: 'tls', listen_port: 5110, total_calls: 0, max_duration_s: 60 },
      },
      PORTS,
      { sipIp: '10.0.0.9', tlsCert: '/c.pem', tlsKey: '/k.pem' },
    ).join(' ');
    expect(args).toContain('-p 5110');
    expect(args).toContain('-t l1');
    expect(args).toContain('-tls_cert /c.pem -tls_key /k.pem');
    expect(args).toContain('-i 10.0.0.9');
    expect(args).toContain('-aa');
    expect(args).not.toContain('-m ');
  });
});

describe('exit codes', () => {
  it.each([
    [0, false, 'passed'],
    [1, false, 'failed_calls'],
    [97, true, 'stopped'],
    [0, true, 'stopped'],
    [null, true, 'stopped'],
    [255, false, 'error'],
    [254, false, 'error'],
  ] as const)('%s (stop asked: %s) is %s', (code, stop, status) => {
    expect(statusOf(code, stop)).toBe(status);
  });
});

describe('message log', () => {
  const log = readFileSync(join(FIXTURES, 'messages.log'), 'utf8');

  it('splits the log into messages with direction and first line', () => {
    const messages = parseLog(log);
    expect(messages).toHaveLength(21);
    expect(messages[0]).toMatchObject({
      direction: 'sent',
      transport: 'UDP',
      first_line: 'INVITE sip:27820000001@127.0.0.1:5110 SIP/2.0',
    });
    expect(messages[0]!.time).toMatch(/Z$/);
    expect(messages[1]!.direction).toBe('received');
  });

  it('judges a challenged call by the answer to its retry, not the challenge', () => {
    const { calls, order } = createMessageReader()(join(FIXTURES, 'register-auth.log'));
    const call = calls.get(order[0]!)!;
    expect(call.messages.map((m) => m.first_line.split(' ')[1])).toEqual([
      'sip:lab.example',
      '401',
      'sip:lab.example',
      '200',
    ]);
    expect(call.summary).toMatchObject({
      method: 'REGISTER',
      final_code: 200,
      outcome: 'answered',
    });
  });

  it('groups messages into calls and summarises each', () => {
    const { calls, order } = createMessageReader()(join(FIXTURES, 'messages.log'));
    expect(order).toHaveLength(3);
    const first = calls.get(order[0]!)!.summary;
    expect(first).toMatchObject({
      method: 'INVITE',
      from: '27110000000',
      to: '27820000001',
      final_code: 200,
      outcome: 'answered',
      message_count: 7,
    });
    expect(first.id).toMatch(/^[0-9a-f]{32}$/);
  });

  it('counts out-of-call OPTIONS that SIPp answered as pings, not calls', () => {
    const { calls, order, pings } = createMessageReader()(join(FIXTURES, 'uas-pings.log'));
    expect(pings).toBe(2);
    expect(order).toHaveLength(1);
    expect(calls.get(order[0]!)!.summary).toMatchObject({ method: 'INVITE', final_code: 200 });
  });

  it('knows which request a scenario opens by receiving', () => {
    expect(opensWith('<scenario><recv request="OPTIONS"/><send>x</send></scenario>')).toBe(
      'OPTIONS',
    );
    expect(opensWith('<scenario><send><![CDATA[INVITE]]></send><recv response="200"/>')).toBeNull();
    expect(opensWith('<scenario><recv request="INVITE" crlf="true"/>')).toBe('INVITE');
  });

  it('reads nothing from a run that has not logged yet', () => {
    expect(createMessageReader()(join(FIXTURES, 'missing.log')).order).toEqual([]);
  });
});

describe('statistics', () => {
  it("reads SIPp's cumulative counters and durations", () => {
    const stats = readStats(join(FIXTURES, 'stats.csv'))!;
    expect(stats).toMatchObject({ created: 3, successful: 3, failed: 0, current: 0, failures: {} });
    expect(stats.elapsed_s).toBeGreaterThan(20);
    expect(stats.response_time_ms).toBeGreaterThan(0);
  });

  it('is undefined before SIPp writes a row', () => {
    expect(readStats(join(FIXTURES, 'missing.csv'))).toBeUndefined();
  });
});

describe('ladder timings', () => {
  it('gives UTC times to the second and millisecond offsets within each call', () => {
    const { calls, order } = createMessageReader()(join(FIXTURES, 'messages.log'));
    const messages = calls.get(order[1]!)!.messages;
    expect(messages[0]).toMatchObject({ offset_ms: 0 });
    expect(messages[0]!.time).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    const offsets = messages.map((m) => m.offset_ms);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
    expect(offsets.at(-1)).toBeGreaterThan(1000); // the call lasts several seconds
    expect(messages.every((m) => !m.text.includes('\r'))).toBe(true);
  });
});
