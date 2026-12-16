import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ApiError, ValidationError } from '../../../core/api.js';
import type { Codec } from '../scenarios/types.js';

/**
 * Media on disk: <dir>/<name> is what SIPp plays. A WAV is stored twice, A-law in <dir>/pcma/ and µ-law in
 * <dir>/pcmu/, so a scenario plays it in whichever codec it offers.
 */
export function mediaFiles(dir: string) {
  for (const sub of ['pcma', 'pcmu', 'upload']) mkdirSync(join(dir, sub), { recursive: true });
  return {
    path: (name: string, kind: 'wav' | 'pcap', codec: Codec) =>
      kind === 'wav' ? join(dir, codec, name) : join(dir, name),
    exists: (name: string) => existsSync(join(dir, name)) || existsSync(join(dir, 'pcma', name)),

    /** Store an uploaded or seed file. WAVs are converted to 8 kHz mono G.711. Returns the stored size. */
    async store(name: string, kind: 'wav' | 'pcap', source: Buffer | string): Promise<number> {
      if (kind === 'pcap') {
        if (typeof source === 'string') copyFileSync(source, join(dir, name));
        else writeFileSync(join(dir, name), source);
        return statSize(join(dir, name));
      }
      const input = typeof source === 'string' ? source : join(dir, 'upload', name);
      if (typeof source !== 'string') writeFileSync(input, source);
      try {
        await convert(input, join(dir, 'pcma', name), 'pcm_alaw');
        await convert(input, join(dir, 'pcmu', name), 'pcm_mulaw');
      } finally {
        if (typeof source !== 'string') unlinkSync(input);
      }
      return statSize(join(dir, 'pcma', name));
    },

    remove(name: string) {
      for (const p of [join(dir, name), join(dir, 'pcma', name), join(dir, 'pcmu', name)])
        if (existsSync(p)) unlinkSync(p);
    },
  };
}

export type MediaFiles = ReturnType<typeof mediaFiles>;

const statSize = (p: string) => statSync(p).size;

function convert(input: string, output: string, codec: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const ff = spawn('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-i',
      input,
      '-ar',
      '8000',
      '-ac',
      '1',
      '-c:a',
      codec,
      output,
    ]);
    let err = '';
    ff.stderr.on('data', (d) => (err += String(d)));
    ff.on('error', () => reject(new ApiError(503, 'audio converter unavailable')));
    ff.on('close', (code) => (code === 0 ? resolve() : reject(unreadable(err))));
  });
}

const unreadable = (err: string) =>
  new ValidationError({
    content_base64: {
      format: {
        message: `This audio could not be read: ${err.trim().split('\n')[0] || 'unknown format'}`,
      },
    },
  });
