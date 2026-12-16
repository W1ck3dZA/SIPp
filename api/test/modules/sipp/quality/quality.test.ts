import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { CdrRow, CdrSource } from '../../../../src/modules/sipp/quality/types.js';
import { makeApp, signIn } from '../../../helpers.js';
import { spoolFiles } from '../../../../src/modules/sipp/quality/files.js';
import { readPcap } from '../../../../src/modules/sipp/quality/pcap.js';
import { pcap, rtpPacket, udpFrame } from './fake-pcap.js';

const FIXTURES = join(import.meta.dirname, '../../../fixtures');
const CALL_ID = '1-833515@127.0.0.1';
const DIR = '2026-12-16/14/01';
const PING = {
  name: 'Ping',
  role: 'uac',
  steps: [
    { type: 'send_request', method: 'OPTIONS' },
    { type: 'expect_response', code: 200 },
  ],
};
const stream = (mos: number | null, packets: number) => ({
  mos,
  packets,
  lost: 0,
  jitter_avg_ms: 0.5,
  jitter_max_ms: 2,
  codec: 8,
});
const ROW: CdrRow = {
  call_id: CALL_ID,
  captured_local: '2026-12-16 14:01:45.786',
  connected_s: 30,
  last_code: 200,
  dir: DIR,
  caller_to_callee: stream(4.5, 1500),
  callee_to_caller: stream(3.2, 1500),
};

/** A spool with the call's WAV, SIP pcap and RTP pcap where VoIPmonitor would put them. */
function spool() {
  const root = mkdtempSync(join(tmpdir(), 'sipp-spool-'));
  for (const kind of ['SIP', 'RTP', 'AUDIO']) mkdirSync(join(root, DIR, kind), { recursive: true });
  writeFileSync(join(root, DIR, 'AUDIO', `${CALL_ID}.wav`), 'RIFF-wave');
  writeFileSync(
    join(root, DIR, 'SIP', `${CALL_ID}.pcap`),
    pcap([
      [1, 0, 'INVITE'],
      [9, 0, 'BYE'],
    ]),
  );
  const rtp = Array.from({ length: 100 }, (_, i) => {
    const frame = udpFrame('10.0.0.1:20400', '10.0.0.2:20000', rtpPacket(i, i * 160));
    return [5, i * 20000, frame] as [number, number, Buffer];
  }).map(([s, us, f]) => [s + Math.floor(us / 1e6), us % 1e6, f] as [number, number, Buffer]);
  writeFileSync(join(root, DIR, 'RTP', `${CALL_ID}.pcap`), pcap(rtp));
  return root;
}

describe('call quality from VoIPmonitor', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup(cdrs?: CdrSource) {
    const made = await makeApp({ cdrs, env: { SIPP_API_VOIPMONITOR_SPOOL: spool() } });
    close = () => made.app.close();
    const me = await signIn(made.app);
    const scenario = (await me.send('PUT', 'scenarios', PING)).body.data.id;
    const settings = { target_host: 'pbx.example.com', number: '1', total_calls: 3 };
    const id = (await me.send('PUT', 'runs', { scenario_id: scenario, settings })).body.data.id;
    const dir = join(made.dataDir, 'runs', id);
    mkdirSync(dir, { recursive: true });
    copyFileSync(join(FIXTURES, 'messages.log'), join(dir, 'messages.log'));
    const calls = (await me.send('GET', `runs/${id}/calls`)).body.data as {
      id: string;
      call_id: string;
    }[];
    const key = (callId: string) => calls.find((c) => c.call_id === callId)!.id;
    const other = calls.find((c) => c.call_id !== CALL_ID)!.id;
    return { ...made, me, id, captured: key(CALL_ID), other };
  }

  const fixed = (rows: CdrRow[]): CdrSource & { asked: string[][] } => {
    const asked: string[][] = [];
    return {
      asked,
      find: async (ids) => (asked.push(ids), rows.filter((r) => ids.includes(r.call_id))),
      close: async () => undefined,
    };
  };

  it('is off without a database: no quality on runs or calls, and no downloads', async () => {
    const { me, id, captured } = await setup();
    expect((await me.send('GET', `runs/${id}`)).body.data.quality).toBeNull();
    expect((await me.send('GET', `runs/${id}/calls/${captured}`)).body.data.quality).toBeNull();
    expect((await me.send('GET', `runs/${id}/calls/${captured}/audio`)).status).toBe(404);
  });

  it('sums up the run and shows each call by its worse direction', async () => {
    const cdrs = fixed([ROW]);
    const { me, id, captured, other } = await setup(cdrs);
    const run = (await me.send('GET', `runs/${id}`)).body.data;
    expect(run.quality).toEqual({
      status: 'ok',
      captured: 1,
      with_audio: 1,
      mos_avg: 3.2,
      mos_min: 3.2,
      poor: 1,
      loss_pct: 0,
      jitter_avg_ms: 0.5,
      grades: { good: 0, fair: 0, poor: 1, bad: 0 },
    });
    expect(cdrs.asked[0]).toHaveLength(3);
    const call = (await me.send('GET', `runs/${id}/calls/${captured}`)).body.data.quality;
    expect(call).toMatchObject({
      status: 'captured',
      has_audio: true,
      has_pcap: true,
      last_code: 200,
    });
    expect(call.caller_to_callee.mos).toBe(4.5);
    expect(call).not.toHaveProperty('dir');
    const missed = (await me.send('GET', `runs/${id}/calls/${other}`)).body.data.quality;
    expect(missed).toEqual({ status: 'not_captured' });
  });

  it('serves the WAV and the SIP and RTP merged into one pcap', async () => {
    const { app, me, id, captured, other } = await setup(fixed([ROW]));
    const url = `${me.base}/runs/${id}/calls/${captured}`;
    const get = (path: string) =>
      app.inject({ method: 'GET', url: `${url}/${path}`, headers: { 'x-auth-token': me.token } });
    const wav = await get('audio');
    expect(wav.statusCode).toBe(200);
    expect(wav.headers['content-type']).toBe('audio/wav');
    expect(wav.headers['content-disposition']).toBe(`attachment; filename="call-${captured}.wav"`);
    expect(wav.body).toBe('RIFF-wave');
    const cap = await get('pcap');
    expect(cap.headers['content-type']).toBe('application/vnd.tcpdump.pcap');
    const merged = readPcap(cap.rawPayload)!.records.map((r) => r.subarray(16));
    expect(merged).toHaveLength(102);
    expect([merged[0]!.toString(), merged.at(-1)!.toString()]).toEqual(['INVITE', 'BYE']);
    expect((await me.send('GET', `runs/${id}/calls/${other}/pcap`)).status).toBe(404);
  });

  it('lists every recorded call for the charts, and a call second by second', async () => {
    const { me, id, captured, other } = await setup(fixed([ROW]));
    const q = (await me.send('GET', `runs/${id}/quality`)).body.data;
    expect(q).toMatchObject({ captured: 1, mos_min: 3.2, grades: { poor: 1 } });
    expect(q.calls).toEqual([
      {
        id: captured,
        call_id: CALL_ID,
        started: expect.stringMatching(/Z$/),
        mos: 3.2,
        caller_to_callee: { mos: 4.5, loss_pct: 0, jitter_avg_ms: 0.5 },
        callee_to_caller: { mos: 3.2, loss_pct: 0, jitter_avg_ms: 0.5 },
        last_code: 200,
        connected_s: 30,
      },
    ]);
    const t = (await me.send('GET', `runs/${id}/calls/${captured}/timeline`)).body.data;
    expect(t.seconds).toBe(2);
    expect(t.caller_to_callee.map((p: { packets: number }) => p.packets)).toEqual([50, 50]);
    expect((await me.send('GET', `runs/${id}/calls/${other}/timeline`)).status).toBe(404);
  });

  it('has no quality list or timeline when capture is off', async () => {
    const { me, id, captured } = await setup();
    expect((await me.send('GET', `runs/${id}/quality`)).status).toBe(404);
    expect((await me.send('GET', `runs/${id}/calls/${captured}/timeline`)).status).toBe(404);
  });

  it('keeps the pages working when the database is down, and says so', async () => {
    const down: CdrSource = {
      find: async () => Promise.reject(new Error('ECONNREFUSED')),
      close: async () => undefined,
    };
    const { me, id, captured } = await setup(down);
    expect((await me.send('GET', `runs/${id}`)).body.data.quality).toEqual({
      status: 'unavailable',
    });
    expect((await me.send('GET', `runs/${id}/calls/${captured}`)).body.data.quality).toEqual({
      status: 'unavailable',
    });
    const res = await me.send('GET', `runs/${id}/calls/${captured}/audio`);
    expect(res.status).toBe(503);
    expect(res.body.message).toBe('recorder unavailable');
    expect((await me.send('GET', `runs/${id}/quality`)).status).toBe(503);
  });

  it('never reads outside the spool for a Call-ID with a path in it', () => {
    const root = spool();
    writeFileSync(join(root, DIR, 'secret.wav'), 'no');
    const files = spoolFiles(root);
    expect(files.audio(ROW)).toBe(join(root, DIR, 'AUDIO', `${CALL_ID}.wav`));
    for (const call_id of ['../secret', '..', 'a/b', 'a\\b'])
      expect(files.audio({ ...ROW, call_id })).toBeNull();
  });
});
