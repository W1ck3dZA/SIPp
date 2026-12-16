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
  inject: 'inject.csv',
} as const;

/** RTP ports each run slot gets: SIPp hands each call its own pair from the block, and reuses them in turn. */
export const MEDIA_BLOCK = 400;

/** The From user when a run sets no caller: the product's name, not the engine's. */
export const DEFAULT_CALLER = 'ladder';

/** How the password appears in the command people see; SIPp itself gets the real one. */
export const HIDDEN = '********';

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
      '-max_rtp_port': ports.media + MEDIA_BLOCK - 1,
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

/** The domain for [domain]: the one set, or the target as host:port (IPv6 in brackets). */
const domainOf = (s: CallSettings) => {
  const host =
    s.target_host.includes(':') && !s.target_host.startsWith('[')
      ? `[${s.target_host}]`
      : s.target_host;
  return s.domain || `${host}:${s.target_port}`;
};

/** The login, list and SIP domain of a calling run. */
function callExtras(s: CallSettings, password = HIDDEN): string[] {
  return [
    ...['-key', 'domain', domainOf(s)],
    ...(s.auth_user ? ['-au', s.auth_user, '-ap', password] : []),
    // SIPp signs the digest for sip:<host:port> unless told otherwise; with a domain, sign for the domain.
    ...pairs({ '-auth_uri': s.domain || undefined }),
    ...pairs({ '-inf': s.list_id ? FILES.inject : undefined }),
  ];
}

/**
 * The command line for one run. Every path is relative to the run's folder, which is SIPp's working directory.
 * Without a password the login's is shown hidden, for the command people see.
 */
export function buildArgs(
  run: Pick<Run, 'role' | 'settings'> & { id?: string },
  ports: Ports,
  o: EngineOptions,
  password?: string,
): string[] {
  const s = run.settings;
  if (isCall(run.role, s)) {
    return [
      `${s.target_host}:${s.target_port}`,
      ...pairs({ '-s': s.number || undefined, '-p': ports.sip }),
      ...['-key', 'caller', s.caller || DEFAULT_CALLER],
      ...callExtras(s, password),
      ...rateArgs(s.rate),
      ...pairs({ '-m': s.total_calls, '-l': s.max_concurrent }),
      // SIPp's Call-ID is <call>-<pid>@<ip>, and the pid repeats in a container: tag it with the run instead, so
      // every run's Call-IDs are new (VoIPmonitor files each call under its Call-ID).
      ...pairs({ '-cid_str': run.id ? `%u-${run.id.slice(0, 12)}@%s` : undefined }),
      '-aa',
      ...commonArgs(s, ports, o),
    ];
  }
  const listen = 'listen_port' in s ? s.listen_port : ports.sip;
  return [
    ...pairs({ '-p': listen, '-m': s.total_calls > 0 ? s.total_calls : undefined }),
    ...['-key', 'caller', DEFAULT_CALLER],
    // Answer a PBX's out-of-call OPTIONS pings (and INFO, NOTIFY, UPDATE) with 200, outside the calls.
    '-aa',
    ...commonArgs(s, ports, o),
  ];
}

/** The command as one line, for people to copy into a terminal. */
export const commandLine = (bin: string, args: string[]) =>
  [bin, ...args]
    .map((a) => (/^[\w./:@=,-]+$/.test(a) ? a : `'${a.replace(/'/g, "'\\''")}'`))
    .join(' ');
