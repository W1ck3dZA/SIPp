import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { toIso } from '../../../../core/api.js';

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

type Parsed = {
  calls: Map<string, { summary: CallSummary; messages: SipMessage[] }>;
  order: string[];
};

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

function group(messages: SipMessage[]): Parsed {
  const calls: Parsed['calls'] = new Map();
  const order: string[] = [];
  const starts = new Map<string, number>();
  for (const m of messages) {
    const callId = header(m.text, 'Call-ID|i');
    if (!callId) continue;
    let entry = calls.get(callId);
    if (entry === undefined) {
      const method =
        (m.first_line.startsWith('SIP/')
          ? header(m.text, 'CSeq').split(' ')[1]
          : m.first_line.split(' ')[0]) ?? '';
      entry = {
        messages: [],
        summary: {
          id: callKey(callId),
          call_id: callId,
          started: m.time,
          ended: m.time,
          method,
          from: userOf(header(m.text, 'From|f')),
          to: userOf(header(m.text, 'To|t')),
          final_code: null,
          outcome: 'no_answer',
          message_count: 0,
        },
      };
      calls.set(callId, entry);
      order.push(callId);
    }
    const start = starts.get(callId) ?? m.offset_ms;
    starts.set(callId, start);
    entry.messages.push({ ...m, offset_ms: m.offset_ms - start });
    finalise(entry.summary, m);
  }
  return { calls, order };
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

/** Parse a run's message log once per size, so polling a live run doesn't re-read an unchanged file. */
export function createMessageReader() {
  const cache = new Map<string, { size: number; parsed: Parsed }>();
  return (path: string): Parsed => {
    if (!existsSync(path)) return { calls: new Map(), order: [] };
    const size = statSync(path).size;
    const hit = cache.get(path);
    if (hit && hit.size === size) return hit.parsed;
    const parsed = group(parseLog(readFileSync(path, 'utf8')));
    if (cache.size > 20) cache.clear();
    cache.set(path, { size, parsed });
    return parsed;
  };
}
