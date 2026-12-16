import type { CallSettings, Run, Settings, Transport } from '../types.js';

export type Ports = { sip: number; media: number; control: number };
export type EngineOptions = { sipIp: string; tlsCert?: string; tlsKey?: string };

const TRANSPORT: Record<Transport, string> = { udp: 'u1', tcp: 't1', tls: 'l1' };

/** The files every run writes, relative to its own folder. */
export const FILES = {
  scenario: 'scenario.xml',
  messages: 'messages.log',
  errors: 'errors.log',
  stats: 'stats.csv',
  output: 'output.log',
} as const;

export const isCall = (role: Run['role'], s: Settings): s is CallSettings =>
  role === 'uac' && 'target_host' in s;

/** SIPp takes whole calls per period: below 1 call a second, stretch the period instead. */
function rateArgs(rate: number): string[] {
  if (rate >= 1) return ['-r', String(Math.round(rate)), '-rp', '1000'];
  return ['-r', '1', '-rp', String(Math.round(1000 / rate))];
}

type Flags = Record<string, string | number | undefined>;

/** Flags with values, in order; a flag whose value is undefined is left out. */
const pairs = (flags: Flags) =>
  Object.entries(flags).flatMap(([k, v]) => (v === undefined ? [] : [k, String(v)]));

const TRACE = ['-nostdin', '-trace_msg', '-trace_err', '-trace_stat'];

function commonArgs(s: Settings, ports: Ports, o: EngineOptions): string[] {
  const tls = s.transport === 'tls' && o.tlsCert && o.tlsKey;
  return [
    ...pairs({
      '-sf': FILES.scenario,
      '-t': TRANSPORT[s.transport],
      '-mp': ports.media,
      '-cp': ports.control,
    }),
    ...pairs({ '-timeout': `${s.max_duration_s}s`, '-i': o.sipIp || undefined }),
    ...pairs({ '-tls_cert': tls ? o.tlsCert : undefined, '-tls_key': tls ? o.tlsKey : undefined }),
    ...TRACE,
    ...pairs({
      '-message_file': FILES.messages,
      '-error_file': FILES.errors,
      '-stf': FILES.stats,
      '-fd': 1,
    }),
  ];
}

/** The command line for one run. Every path is relative to the run's folder, which is SIPp's working directory. */
export function buildArgs(
  run: Pick<Run, 'role' | 'settings'>,
  ports: Ports,
  o: EngineOptions,
): string[] {
  const s = run.settings;
  if (isCall(run.role, s)) {
    return [
      `${s.target_host}:${s.target_port}`,
      ...pairs({ '-s': s.number, '-p': ports.sip }),
      ...['-key', 'caller', s.caller],
      ...rateArgs(s.rate),
      ...pairs({ '-m': s.total_calls, '-l': s.max_concurrent }),
      '-aa',
      ...commonArgs(s, ports, o),
    ];
  }
  const listen = 'listen_port' in s ? s.listen_port : ports.sip;
  return [
    ...pairs({ '-p': listen, '-m': s.total_calls > 0 ? s.total_calls : undefined }),
    ...['-key', 'caller', 'sipp'],
    ...commonArgs(s, ports, o),
  ];
}

/** The command as one line, for people to copy into a terminal. */
export const commandLine = (bin: string, args: string[]) =>
  [bin, ...args]
    .map((a) => (/^[\w./:@=,-]+$/.test(a) ? a : `'${a.replace(/'/g, "'\\''")}'`))
    .join(' ');
