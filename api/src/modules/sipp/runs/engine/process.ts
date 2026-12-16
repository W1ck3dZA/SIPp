import { spawn, type ChildProcess } from 'node:child_process';
import { closeSync, mkdirSync, openSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RunStatus } from '../types.js';
import { FILES } from './args.js';
import { tail } from './stats.js';

export type ExitResult = { status: RunStatus; exit_code: number | null; error: string | null };
export type Live = { child: ChildProcess; stopRequested: boolean; timers: NodeJS.Timeout[] };

/** SIPp's exit codes: 0 every call passed, 1 some failed, 97 stopped by command, 99 nothing to do. */
export function statusOf(code: number | null, stopRequested: boolean): RunStatus {
  if (code === 0 || code === 99) return stopRequested ? 'stopped' : 'passed';
  if (code === 1) return 'failed_calls';
  if (code === 97 || (code === null && stopRequested)) return 'stopped';
  return 'error';
}

/** Start SIPp in its own folder with the scenario written next to it. onExit runs exactly once. */
export function spawnRun(
  o: { bin: string; args: string[]; dir: string; xml: string; inject?: string },
  onExit: (r: ExitResult) => void,
): Live {
  mkdirSync(o.dir, { recursive: true });
  writeFileSync(join(o.dir, FILES.scenario), o.xml);
  if (o.inject !== undefined) writeFileSync(join(o.dir, FILES.inject), o.inject, { mode: 0o600 });
  const out = openSync(join(o.dir, FILES.output), 'a');
  const child = spawn(o.bin, o.args, { cwd: o.dir, stdio: ['ignore', out, out] });
  closeSync(out);
  const entry: Live = { child, stopRequested: false, timers: [] };
  let done = false;
  const finish = (code: number | null, spawnError?: Error) => {
    if (done) return;
    done = true;
    entry.timers.forEach(clearTimeout);
    const status = spawnError ? 'error' : statusOf(code, entry.stopRequested);
    onExit({
      status,
      exit_code: code,
      error: status === 'error' ? reason(o.dir, spawnError) : null,
    });
  };
  child.on('error', (err) => finish(null, err));
  child.on('exit', (code) => finish(code));
  return entry;
}

/** SIGUSR1 asks SIPp to stop placing calls and end when the current ones finish; then TERM, then KILL. */
export function stopProcess(entry: Live): void {
  entry.stopRequested = true;
  entry.child.kill('SIGUSR1');
  entry.timers.push(setTimeout(() => entry.child.kill('SIGTERM'), 15_000));
  entry.timers.push(setTimeout(() => entry.child.kill('SIGKILL'), 20_000));
}

/** Why a run failed, from SIPp's own last words. */
function reason(runDir: string, spawnError?: Error): string {
  if (spawnError) return `The test engine could not start: ${spawnError.message}`;
  const lines = tail(join(runDir, FILES.output), 4096)
    .split('\n')
    .map((l) => l.replace(/^\S+\t\S+\t\S+: /, '').trim())
    .filter((l) => l && !/^[-=|+ ]+$/.test(l) && !l.startsWith("Use 'sipp -h'"));
  return lines.slice(-3).join(' ').slice(0, 500) || 'The test engine ended with an error';
}
