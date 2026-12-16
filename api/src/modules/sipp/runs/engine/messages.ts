import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { toIso } from '../../../../core/api.js';
import { FILES } from './args.js';

export type SipMessage = {
  /** When SIPp logged it, in UTC to the second. */
  time: string;
  /** Milliseconds after the first message of the same call, for the ladder's timings. */
  offset_ms: number;
  direction: 'sent' | 'received';
  transport: string;
  first_line: string;
  text: string;
};

export type CallSummary = {
  id: string;
  call_id: string;
  started: string;
  ended: string;
  method: string;
  from: string;
  to: string;
  final_code: number | null;
  outcome: 'answered' | 'failed' | 'no_answer';
  message_count: number;
};

type Entry = { summary: CallSummary; messages: SipMessage[] };
type Parsed = {
  calls: Map<string, Entry>;
  order: string[];
  /** Out-of-call OPTIONS, INFO, NOTIFY and UPDATE that SIPp answered by itself (-aa), such as a PBX's keep-alive pings. */
  pings: number;
};

/** The requests -aa answers with a 200 when they arrive outside any call. */
const AUTO_ANSWERED = new Set(['OPTIONS', 'INFO', 'NOTIFY', 'UPDATE']);

const SEPARATOR = /^-{47} (\S+)$/m;
const header = (text: string, name: string) =>
  text.match(new RegExp(`^(?:${name}):\\s*(.*)$`, 'im'))?.[1]?.trim() ?? '';
const userOf = (value: string) =>
  value.match(/sips?:([^@;>]+)@/)?.[1] ?? value.match(/sips?:([^;>]+)/)?.[1] ?? '';
/** Call-IDs are free text; their hash is the 32-hex id the API uses for one call. */
export const callKey = (callId: string) =>
  createHash('sha256').update(callId).digest('hex').slice(0, 32);

/** Split SIPp's -trace_msg log into messages: "---- <time>" then "UDP message sent [n] bytes:" then the message. */
export function parseLog(log: string): SipMessage[] {
  const parts = log.split(SEPARATOR);
  const out: SipMessage[] = [];
  for (let i = 1; i < parts.length; i += 2) {
    const body = parts[i + 1] ?? '';
    const head = body.match(/^\s*(\S+) message (sent|received)/);
    const text = body
      .replace(/^\s*\S+ message (sent|received)[^\n]*\n\n?/, '')
      .replace(/\r\n/g, '\n')
      .trimEnd();
    const at = Date.parse(parts[i] ?? '');
    if (!head || !text || Number.isNaN(at)) continue;
    out.push({
      time: toIso(new Date(at)),
      offset_ms: at, // made relative to the call's first message in group()
      direction: head[2] as SipMessage['direction'],
      transport: head[1] ?? '',
      first_line: text.split('\n')[0] ?? '',
      text,
    });
  }
  return out;
}

const methodOf = (m: SipMessage) =>
  (m.first_line.startsWith('SIP/')
    ? header(m.text, 'CSeq').split(' ')[1]
    : m.first_line.split(' ')[0]) ?? '';

function entryFor(callId: string, m: SipMessage): Entry {
  return {
    messages: [],
    summary: {
      id: callKey(callId),
      call_id: callId,
      started: m.time,
      ended: m.time,
      method: methodOf(m),
      from: userOf(header(m.text, 'From|f')),
      to: userOf(header(m.text, 'To|t')),
      final_code: null,
      outcome: 'no_answer',
      message_count: 0,
    },
  };
}

/** A Call-ID opened by a request SIPp answered by itself, unless the scenario opens by receiving that request. */
const isPing = (m: SipMessage, opens: string | null) =>
  m.direction === 'received' &&
  !m.first_line.startsWith('SIP/') &&
  AUTO_ANSWERED.has(methodOf(m)) &&
  methodOf(m) !== opens;

function group(messages: SipMessage[], opens: string | null): Parsed {
  const parsed: Parsed = { calls: new Map(), order: [], pings: 0 };
  const pings = new Set<string>();
  const starts = new Map<string, number>();
  for (const m of messages) {
    const callId = header(m.text, 'Call-ID|i');
    if (!callId || pings.has(callId)) continue;
    let entry = parsed.calls.get(callId);
    if (entry === undefined) {
      if (isPing(m, opens)) {
        pings.add(callId);
        parsed.pings += 1;
        continue;
      }
      entry = entryFor(callId, m);
      parsed.calls.set(callId, entry);
      parsed.order.push(callId);
    }
    const start = starts.get(callId) ?? m.offset_ms;
    starts.set(callId, start);
    entry.messages.push({ ...m, offset_ms: m.offset_ms - start });
    finalise(entry.summary, m);
  }
  return parsed;
}

/** The request a scenario begins by receiving, or null when it begins by sending. */
export function opensWith(xml: string): string | null {
  const first = xml.match(/<(send|recv)\b[^>]*>/);
  if (first?.[1] !== 'recv') return null;
  return first[0].match(/\brequest\s*=\s*"([^"]+)"/)?.[1]?.toUpperCase() ?? null;
}

/** Still open: no final response yet, or only an auth challenge, which the request is sent again to answer. */
const undecided = (code: number | null) => code === null || code === 401 || code === 407;

/** The first final response to the call's first request decides how the call went; a challenge waits for the retry's. */
function finalise(s: CallSummary, m: SipMessage) {
  s.ended = m.time;
  s.message_count += 1;
  const code = Number(m.first_line.match(/^SIP\/2\.0 (\d{3})/)?.[1] ?? 0);
  if (code >= 200 && undecided(s.final_code) && header(m.text, 'CSeq').endsWith(` ${s.method}`)) {
    s.final_code = code;
    s.outcome = code < 300 ? 'answered' : 'failed';
  }
}

const scenarioOpens = (log: string) => {
  const xml = join(dirname(log), FILES.scenario);
  return existsSync(xml) ? opensWith(readFileSync(xml, 'utf8')) : null;
};

/**
 * Parse a run's message log once per size, so polling a live run doesn't re-read an unchanged file.
 * The scenario beside it says which requests open a call rather than being pings.
 */
export function createMessageReader() {
  const cache = new Map<string, { size: number; parsed: Parsed }>();
  return (path: string): Parsed => {
    if (!existsSync(path)) return { calls: new Map(), order: [], pings: 0 };
    const size = statSync(path).size;
    const hit = cache.get(path);
    if (hit && hit.size === size) return hit.parsed;
    const parsed = group(parseLog(readFileSync(path, 'utf8')), scenarioOpens(path));
    if (cache.size > 20) cache.clear();
    cache.set(path, { size, parsed });
    return parsed;
  };
}
