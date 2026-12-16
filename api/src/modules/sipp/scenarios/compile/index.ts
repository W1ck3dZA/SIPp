import type { Codec, Method, Role, Step } from '../types.js';
import { REASONS } from './reasons.js';
import { request, response, type MessageContext } from './messages.js';
import { PAYLOAD } from './sdp.js';

export type MediaFile = { path: string; kind: 'wav' | 'pcap' };
export type CompileInput = { name: string; role: Role; codec: Codec; steps: Step[] };
/** Per run: with a SIP domain set, From carries it too; otherwise From is this side's own address. */
export type CompileOptions = { domain?: boolean };

/** What the compiler tracks while it walks the steps. */
type State = {
  index: number;
  inviteIndex: number;
  cseq: number;
  inviteCseq: number;
  answering?: Method;
  rtdDone: boolean;
  captures: boolean;
  domain: boolean;
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const cdata = (text: string) =>
  `    <![CDATA[\n\n${indent(text.replace(/]]>/g, ']] >'))}\n\n    ]]>`;
const indent = (text: string) =>
  text
    .split('\n')
    .map((l) => (l ? `      ${l}` : ''))
    .join('\n');
const attrs = (o: Record<string, string | number | boolean | undefined>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== false)
    .map(([k, v]) => ` ${k}="${esc(String(v))}"`)
    .join('');

/** Turn a list of steps into a SIPp scenario. `media` resolves a media name to a file the run can read. */
export function compile(input: CompileInput, media: Media, o: CompileOptions = {}): string {
  const state: State = {
    index: 0,
    inviteIndex: -1,
    cseq: 0,
    inviteCseq: 0,
    rtdDone: false,
    captures: false,
    domain: Boolean(o.domain),
  };
  state.captures = input.role === 'uas' && input.steps.some((s) => s.type === 'send_request');
  const body = input.steps.map((step) => element(step, input, state, media)).join('\n\n');
  return [
    '<?xml version="1.0" encoding="ISO-8859-1" ?>',
    '<!DOCTYPE scenario SYSTEM "sipp.dtd">',
    `<scenario name="${esc(input.name)}">`,
    body,
    '</scenario>',
    '',
  ].join('\n');
}

function element(step: Step, input: CompileInput, s: State, media: Media): string {
  if (step.type === 'label') return `  <label id="${esc(step.id)}"/>`;
  const out = build(step, input, s, media);
  s.index += 1;
  return out;
}

type Media = (name: string) => MediaFile;
type Builder<T extends Step['type']> = (
  step: Extract<Step, { type: T }>,
  input: CompileInput,
  s: State,
  media: Media,
) => string;
type Builders = { [T in Exclude<Step['type'], 'label'>]: Builder<T> };

/** One builder per step type. Labels are written by element() and never count as messages. */
const BUILDERS: Builders = {
  send_request: (step, input, s) => sendRequest(step, input, s),
  send_response(step, input, s) {
    const text = response(
      step.code,
      step.reason || REASONS[step.code] || 'Response',
      context(input, s, '[branch]'),
      step,
    );
    return `  <send${attrs({ retrans: step.code >= 200 && s.answering === 'INVITE' ? 500 : undefined })}>\n${cdata(text)}\n  </send>`;
  },
  expect_response(step, input, s) {
    const rtd =
      input.role === 'uac' &&
      !s.rtdDone &&
      step.code >= 200 &&
      step.code < 300 &&
      s.inviteIndex >= 0;
    if (rtd) s.rtdDone = true;
    const auth = step.code === 401 || step.code === 407; // keep the challenge for a request with auth
    return `  <recv${attrs({ response: step.code, optional: step.optional, next: step.next, rtd, auth })}/>`;
  },
  expect_request: (step, _input, s) => expectRequest(step, s),
  pause: (step) =>
    step.max_ms && step.max_ms > step.ms
      ? `  <pause distribution="uniform" min="${step.ms}" max="${step.max_ms}"/>`
      : `  <pause milliseconds="${step.ms}"/>`,
  play_audio: (step, input, _s, media) => playAudio(media(step.media), input.codec),
};

function build(
  step: Exclude<Step, { type: 'label' }>,
  input: CompileInput,
  s: State,
  media: Media,
): string {
  const builder = BUILDERS[step.type] as Builder<typeof step.type>;
  return builder(step, input, s, media);
}

function context(input: CompileInput, s: State, branch: string): MessageContext {
  return {
    role: input.role,
    codec: input.codec,
    cseq: s.cseq,
    branch,
    answering: s.answering,
    domain: s.domain,
  };
}

/** ACK and CANCEL reuse the INVITE's CSeq number; every other request takes the next one. */
function nextCseq(method: Method, s: State): number {
  if (method === 'ACK' || method === 'CANCEL') return s.inviteCseq;
  s.cseq += 1;
  if (method === 'INVITE') {
    s.inviteIndex = s.index;
    s.inviteCseq = s.cseq;
  }
  return s.cseq;
}

function sendRequest(
  step: Extract<Step, { type: 'send_request' }>,
  input: CompileInput,
  s: State,
): string {
  const reuse = step.method === 'CANCEL' || (step.method === 'ACK' && step.same_transaction);
  const branch = reuse && s.inviteIndex >= 0 ? `[branch-${s.index - s.inviteIndex}]` : '[branch]';
  const ctx = { ...context(input, s, branch), cseq: nextCseq(step.method, s) };
  const retrans = step.method === 'ACK' ? undefined : 500;
  return `  <send${attrs({ retrans })}>\n${cdata(request(step.method, ctx, step))}\n  </send>`;
}

function expectRequest(step: Extract<Step, { type: 'expect_request' }>, s: State): string {
  s.answering = step.method;
  const head = `  <recv${attrs({ request: step.method, optional: step.optional, next: step.next })}`;
  if (!(s.captures && step.method === 'INVITE')) return `${head}/>`;
  const ereg = (header: string, regexp: string, to: string) =>
    `      <ereg regexp="${esc(regexp)}" search_in="hdr" header="${header}" assign_to="${to}"/>`;
  return [
    `${head}>`,
    '    <action>',
    ereg('From:', '.*', 'remote_from'),
    ereg('To:', '.*', 'local_to'),
    ereg('Contact:', 'sip:[^>;]*', 'remote_contact'),
    '    </action>',
    '  </recv>',
  ].join('\n');
}

function playAudio(file: MediaFile, codec: Codec): string {
  const exec =
    file.kind === 'wav'
      ? `rtp_stream="${esc(file.path)},1,${PAYLOAD[codec]}"`
      : `play_pcap_audio="${esc(file.path)}"`;
  return `  <nop>\n    <action>\n      <exec ${exec}/>\n    </action>\n  </nop>`;
}
