import { REQUEST_METHODS, type Method, type Step } from './types.js';

type Add = (field: string, rule: string, message: string) => void;
type Raw = Record<string, unknown>;

const LABEL = /^[A-Za-z0-9_-]{1,32}$/;
const isMethod = (m: unknown): m is Method => REQUEST_METHODS.includes(m as Method);
const code = (v: unknown) =>
  Number.isInteger(v) && Number(v) >= 100 && Number(v) <= 699 ? Number(v) : NaN;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined);
const flag = (v: unknown) => (v === true ? true : undefined);

type Reader = (raw: Raw, at: string, add: Add) => Step | undefined;
const nextOf = (raw: Raw) => (typeof raw.next === 'string' && raw.next ? raw.next : undefined);

function method(raw: Raw, at: string, add: Add): Method | undefined {
  if (isMethod(raw.method)) return raw.method;
  return void add(`${at}.method`, 'enum', `Choose one of ${REQUEST_METHODS.join(', ')}`);
}

function responseCode(raw: Raw, at: string, add: Add): number | undefined {
  const c = code(raw.code);
  if (!Number.isNaN(c)) return c;
  return void add(`${at}.code`, 'minimum', 'Use a SIP response code from 100 to 699');
}

function pause(raw: Raw, at: string, add: Add): Step | undefined {
  const ms = Number(raw.ms);
  const max = raw.max_ms === undefined || raw.max_ms === null ? undefined : Number(raw.max_ms);
  if (!Number.isInteger(ms) || ms < 0 || ms > 3_600_000)
    return void add(`${at}.ms`, 'maximum', 'Use 0 to 3600000 milliseconds');
  if (max !== undefined && (!Number.isInteger(max) || max < ms)) {
    return void add(`${at}.max_ms`, 'minimum', 'The longest pause must be at least the shortest');
  }
  return { type: 'pause', ms, max_ms: max };
}

const ms = (v: unknown) => (v === undefined || v === null || v === '' ? undefined : Number(v));
const badMs = (v: number | undefined) =>
  v !== undefined && (!Number.isInteger(v) || v < 1 || v > 3_600_000);
const labelOf = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

function expectRequest(raw: Raw, at: string, add: Add): Step | undefined {
  const m = method(raw, at, add);
  const wait = ms(raw.wait_ms);
  const max = ms(raw.max_wait_ms);
  if (badMs(wait)) return void add(`${at}.wait_ms`, 'maximum', 'Use 1 to 3600000 milliseconds');
  if (max !== undefined && (wait === undefined || badMs(max) || max < wait))
    return void add(
      `${at}.max_wait_ms`,
      'minimum',
      'The longest wait must be at least the shortest',
    );
  return (
    m && {
      type: 'expect_request',
      method: m,
      optional: flag(raw.optional),
      next: nextOf(raw),
      wait_ms: wait,
      max_wait_ms: max,
      on_timeout: wait === undefined ? undefined : labelOf(raw.on_timeout),
    }
  );
}

function chance(raw: Raw, at: string, add: Add): Step | undefined {
  const percent = Math.round(Number(raw.percent) * 10) / 10;
  if (!(percent >= 0.1 && percent <= 100))
    return void add(`${at}.percent`, 'minimum', 'Use 0.1 to 100 percent');
  const next = labelOf(raw.next);
  if (!next) return void add(`${at}.next`, 'required', 'Choose the label to go to');
  return { type: 'chance', percent, next };
}

function goTo(raw: Raw, at: string, add: Add): Step | undefined {
  const next = labelOf(raw.next);
  if (!next) return void add(`${at}.next`, 'required', 'Choose the label to go to');
  return { type: 'go_to', next };
}

/** One reader per step type. Each reports problems as steps.<n>.<field> and drops unknown fields. */
const READERS: Record<string, Reader> = {
  send_request(raw, at, add) {
    const m = method(raw, at, add);
    return (
      m && {
        type: 'send_request',
        method: m,
        sdp: flag(raw.sdp),
        same_transaction: flag(raw.same_transaction),
        auth: flag(raw.auth),
        headers: text(raw.headers, 2000),
      }
    );
  },
  expect_request: expectRequest,
  send_response(raw, at, add) {
    const c = responseCode(raw, at, add);
    return c === undefined
      ? undefined
      : {
          type: 'send_response',
          code: c,
          reason: text(raw.reason, 60),
          sdp: flag(raw.sdp),
          headers: text(raw.headers, 2000),
        };
  },
  expect_response(raw, at, add) {
    const c = responseCode(raw, at, add);
    return c === undefined
      ? undefined
      : { type: 'expect_response', code: c, optional: flag(raw.optional), next: nextOf(raw) };
  },
  pause,
  play_audio(raw, at, add) {
    if (typeof raw.media !== 'string' || !raw.media)
      return void add(`${at}.media`, 'required', 'Choose the audio to play');
    return { type: 'play_audio', media: raw.media, loop: flag(raw.loop) };
  },
  chance,
  go_to: goTo,
  label(raw, at, add) {
    if (typeof raw.id !== 'string' || !LABEL.test(raw.id))
      return void add(`${at}.id`, 'pattern', 'Use letters, numbers, - or _ (up to 32)');
    return { type: 'label', id: raw.id };
  },
};

function readStep(raw: Raw, at: string, add: Add): Step | undefined {
  const reader =
    typeof raw.type === 'string' && Object.hasOwn(READERS, raw.type)
      ? READERS[raw.type]
      : undefined;
  return reader ? reader(raw, at, add) : void add(`${at}.type`, 'enum', 'Unknown step type');
}

/** Read and check a list of steps: each step, then that every jump goes to a label that exists. */
export function readSteps(value: unknown, add: Add): Step[] {
  if (!Array.isArray(value)) {
    add('steps', 'type', 'steps must be a list');
    return [];
  }
  if (value.length > 200) add('steps', 'maxItems', 'Use at most 200 steps');
  // Keep each step's position, so a later problem names the right step even when one before it was dropped.
  const read = value.map((raw, i) =>
    raw && typeof raw === 'object'
      ? readStep(raw as Raw, `steps.${i}`, add)
      : void add(`steps.${i}`, 'type', 'Each step must be an object'),
  );
  const steps = read.filter((s): s is Step => Boolean(s));
  checkLabels(read, add);
  return steps;
}

function checkLabels(read: (Step | undefined)[], add: Add) {
  const steps = read.filter((s): s is Step => Boolean(s));
  const labels = steps.flatMap((s) => (s.type === 'label' ? [s.id] : []));
  if (new Set(labels).size !== labels.length)
    add('steps', 'unique', 'Each label needs its own name');
  read.forEach((s, i) => {
    if (!s) return;
    if ('next' in s && s.next && !labels.includes(s.next))
      add(`steps.${i}.next`, 'not_found', `There is no label called ${s.next}`);
    if ('on_timeout' in s && s.on_timeout && !labels.includes(s.on_timeout))
      add(`steps.${i}.on_timeout`, 'not_found', `There is no label called ${s.on_timeout}`);
  });
  if (!steps.some((s) => s.type !== 'label')) add('steps', 'minItems', 'Add at least one step');
}
