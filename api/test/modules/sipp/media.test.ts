import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, signIn } from '../../helpers.js';

const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

describe('media', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup() {
    const made = await makeApp();
    close = () => made.app.close();
    return { ...made, me: await signIn(made.app) };
  }

  it('stores a pcap as uploaded', async () => {
    const { me } = await setup();
    const res = await me.send('PUT', 'media', {
      name: 'tone.pcap',
      content_base64: Buffer.from('pcap-bytes').toString('base64'),
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'tone.pcap', kind: 'pcap', size: 10 });
  });

  it('checks the name, duplicates and empty files', async () => {
    const { me } = await setup();
    const content_base64 = Buffer.from('x').toString('base64');
    expect(
      (await me.send('PUT', 'media', { name: '../evil.wav', content_base64 })).body.data,
    ).toHaveProperty('name.pattern');
    expect(
      (await me.send('PUT', 'media', { name: 'empty.pcap', content_base64: '' })).body.data,
    ).toHaveProperty('content_base64.maxLength');
    await me.send('PUT', 'media', { name: 'one.pcap', content_base64 });
    expect(
      (await me.send('PUT', 'media', { name: 'one.pcap', content_base64 })).body.data,
    ).toHaveProperty('name.unique');
  });

  it.runIf(hasFfmpeg)('converts a WAV to 8 kHz A-law and µ-law copies', async () => {
    const { me, dataDir } = await setup();
    const wav = join(dataDir, 'in.wav');
    execFileSync('ffmpeg', [
      '-loglevel',
      'error',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=0.2',
      '-ar',
      '44100',
      wav,
    ]);
    const res = await me.send('PUT', 'media', {
      name: 'tone.wav',
      content_base64: readFileSync(wav).toString('base64'),
    });
    expect(res.status).toBe(201);
    const header = (codec: string) => readFileSync(join(dataDir, 'media', codec, 'tone.wav'));
    expect(header('pcma').readUInt16LE(20)).toBe(6); // WAVE_FORMAT_ALAW
    expect(header('pcmu').readUInt16LE(20)).toBe(7); // WAVE_FORMAT_MULAW
    expect(header('pcma').readUInt32LE(24)).toBe(8000);
  });

  it('will not delete audio a scenario plays', async () => {
    const { me } = await setup();
    const id = (
      await me.send('PUT', 'media', {
        name: 'hold.pcap',
        content_base64: Buffer.from('x').toString('base64'),
      })
    ).body.data.id;
    await me.send('PUT', 'scenarios', {
      name: 'Plays',
      role: 'uac',
      steps: [{ type: 'play_audio', media: 'hold.pcap' }],
    });
    const res = await me.send('DELETE', `media/${id}`);
    expect(res.status).toBe(409);
    expect(res.body.data.used_by).toEqual(['Plays']);
  });
});
