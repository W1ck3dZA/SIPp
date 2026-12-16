import { validator } from '../../../core/api.js';
import type { Limits } from '../../../config/index.js';
import type { AnswerSettings, CallSettings, Transport } from './types.js';

type V = ReturnType<typeof validator>;
type Raw = Record<string, unknown>;

const HOST =
  /^(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)*[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$|^\[?[0-9A-Fa-f:]+\]?$/;
const USER = /^[0-9A-Za-z*#+._-]{1,64}$/;

/** A whole number from `min` to `max`, or the fallback when the field is missing. */
function int(
  v: V,
  raw: Raw,
  field: string,
  [min, max, fallback]: [number, number, number?],
): number {
  const value =
    raw[field] === undefined || raw[field] === null || raw[field] === ''
      ? fallback
      : Number(raw[field]);
  if (value === undefined) {
    v.add(field, 'required', 'Enter a number');
    return 0;
  }
  if (!Number.isInteger(value) || value < min || value > max)
    v.add(field, value > max ? 'maximum' : 'minimum', `Use ${min} to ${max}`);
  return value;
}

function transport(v: V, raw: Raw): Transport {
  const t = (raw.transport ?? 'udp') as Transport;
  if (!['udp', 'tcp', 'tls'].includes(t)) v.add('transport', 'enum', 'Choose UDP, TCP or TLS');
  return t;
}

/** The host to call: a name or an IP address, without sip: or a port. */
function targetHost(v: V, raw: Raw): string {
  const host = typeof raw.target_host === 'string' ? raw.target_host.trim() : '';
  if (!host) v.add('target_host', 'required', 'Enter the host or IP address to call');
  else if (!HOST.test(host))
    v.add('target_host', 'format', 'Enter a host name or IP address, without sip: or a port');
  return host;
}

/** A SIP user part (number or name), or the fallback when it is blank. */
function user(v: V, raw: Raw, field: string, [fallback, message]: [string, string]): string {
  const value = typeof raw[field] === 'string' && raw[field].trim() ? raw[field].trim() : fallback;
  if (!USER.test(value)) v.add(field, 'pattern', message);
  return value;
}

function rate(v: V, raw: Raw, max: number): number {
  const value = raw.rate === undefined ? 1 : Number(raw.rate);
  if (!(value >= 0.01 && value <= max))
    v.add('rate', 'maximum', `Use 0.01 to ${max} calls a second`);
  return value;
}

/** Settings for a calling run, held to the limits set for this server. */
export function parseCall(raw: Raw, limits: Limits): CallSettings {
  const v = validator();
  const settings: CallSettings = {
    transport: transport(v, raw),
    target_host: targetHost(v, raw),
    target_port: int(v, raw, 'target_port', [1, 65535, 5060]),
    number: user(v, raw, 'number', ['', 'Enter the number to call: digits, +, * or #']),
    caller: user(v, raw, 'caller', ['sipp', 'Use digits, letters, +, * or #']),
    rate: rate(v, raw, limits.max_rate),
    total_calls: int(v, raw, 'total_calls', [1, limits.max_calls, 1]),
    max_concurrent: int(v, raw, 'max_concurrent', [1, limits.max_concurrent, 10]),
    max_duration_s: int(v, raw, 'max_duration_s', [5, limits.max_duration_s, 300]),
  };
  v.throw();
  return settings;
}

/** Settings for an answering run. total_calls 0 means answer until stopped. */
export function parseAnswer(raw: Raw, limits: Limits): AnswerSettings {
  const v = validator();
  const settings: AnswerSettings = {
    transport: transport(v, raw),
    listen_port: int(v, raw, 'listen_port', [1024, 65535]),
    total_calls: int(v, raw, 'total_calls', [0, limits.max_calls, 0]),
    max_duration_s: int(v, raw, 'max_duration_s', [
      5,
      limits.max_duration_s,
      limits.max_duration_s,
    ]),
  };
  v.throw();
  return settings;
}
