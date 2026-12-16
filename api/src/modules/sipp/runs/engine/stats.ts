import { closeSync, existsSync, openSync, readSync, statSync } from 'node:fs';

export type RunStats = {
  elapsed_s: number;
  created: number;
  current: number;
  successful: number;
  failed: number;
  call_rate: number;
  retransmissions: number;
  response_time_ms: number;
  call_length_ms: number;
  /** Failure counters SIPp keeps, only the ones above zero, e.g. { timeout_on_recv: 2 }. */
  failures: Record<string, number>;
};

/** Read the last `bytes` of a file, or '' when it doesn't exist yet. */
export function tail(path: string, bytes: number): string {
  if (!existsSync(path)) return '';
  const size = statSync(path).size;
  const length = Math.min(size, bytes);
  const buf = Buffer.alloc(length);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, buf, 0, length, size - length);
  } finally {
    closeSync(fd);
  }
  return buf.toString('utf8');
}

/** "00:00:02:096000" (h:m:s:µs) to milliseconds. */
const duration = (v: string) => {
  const [h = 0, m = 0, s = 0, us = 0] = v.split(':').map(Number);
  return Math.round(((h * 60 + m) * 60 + s) * 1000 + us / 1000);
};
const seconds = (v: string) => {
  const [h = 0, m = 0, s = 0] = v.split(':').map(Number);
  return (h * 60 + m) * 60 + s;
};
const snake = (name: string) =>
  name
    .replace(/^Failed/, '')
    .replace(/\(C\)$/, '')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase();

/** The latest cumulative numbers from SIPp's -trace_stat file. Undefined until SIPp has written a row. */
export function readStats(path: string): RunStats | undefined {
  const text = tail(path, 64 * 1024);
  const header = head(path, 8192).split('\n')[0] ?? '';
  const lines = text
    .trim()
    .split('\n')
    .filter((l) => l && !l.startsWith('StartTime'));
  if (!lines.length) return undefined;
  const names = header.split(';');
  const values = (lines[lines.length - 1] ?? '').split(';');
  const get = (name: string) => values[names.indexOf(name)] ?? '0';
  const failures: Record<string, number> = {};
  names.forEach((n, i) => {
    if (
      n.startsWith('Failed') &&
      n.endsWith('(C)') &&
      n !== 'FailedCall(C)' &&
      Number(values[i]) > 0
    )
      failures[snake(n)] = Number(values[i]);
  });
  return {
    elapsed_s: seconds(get('ElapsedTime(C)')),
    created: Number(get('TotalCallCreated')),
    current: Number(get('CurrentCall')),
    successful: Number(get('SuccessfulCall(C)')),
    failed: Number(get('FailedCall(C)')),
    call_rate: Number(get('CallRate(C)')),
    retransmissions: Number(get('Retransmissions(C)')),
    response_time_ms: duration(get('ResponseTime1(C)')),
    call_length_ms: duration(get('CallLength(C)')),
    failures,
  };
}

/** The first `bytes` of a file: SIPp writes the column names once, on the first line. */
function head(path: string, bytes: number): string {
  if (!existsSync(path)) return '';
  const buf = Buffer.alloc(bytes);
  const fd = openSync(path, 'r');
  try {
    return buf.subarray(0, readSync(fd, buf, 0, bytes, 0)).toString('utf8');
  } finally {
    closeSync(fd);
  }
}
