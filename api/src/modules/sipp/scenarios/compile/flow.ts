import type { Codec, Method, Step } from '../types.js';
import { PAYLOAD } from './sdp.js';
import { attrs, esc, nop } from './xml.js';

export type MediaFile = { path: string; kind: 'wav' | 'pcap' };
type Of<T extends Step['type']> = Extract<Step, { type: T }>;

/** What a receive step needs to know about the scenario so far. */
export type ReceiveState = { index: number; captures: boolean; answering?: Method };

/** A number from min to max, drawn afresh for each call into a call variable. */
const sample = (to: string, min: number, max: number) =>
  `<sample assign_to="${to}" distribution="uniform" min="${min}" max="${max}"/>`;

/** Draw 0 to 100 and go to the label when it falls under the percentage. */
export function chance(step: Of<'chance'>, index: number): string {
  const roll = `roll_${index}`;
  const hit = `hit_${index}`;
  return nop(
    [
      sample(roll, 0, 100),
      `<test assign_to="${hit}" variable="${roll}" compare="less_than" value="${step.percent}"/>`,
    ],
    { test: hit, next: step.next },
  );
}

export const goTo = (step: Of<'go_to'>) => `  <nop${attrs({ next: step.next })}/>`;

const ereg = (header: string, regexp: string, to: string) =>
  `      <ereg regexp="${esc(regexp)}" search_in="hdr" header="${header}" assign_to="${to}"/>`;

/** An INVITE the answering side may later send its own requests for: keep who called and where. */
const captured = (head: string) =>
  [
    `${head}>`,
    '    <action>',
    ereg('From:', '.*', 'remote_from'),
    ereg('To:', '.*', 'local_to'),
    ereg('Contact:', 'sip:[^>;]*', 'remote_contact'),
    '    </action>',
    '  </recv>',
  ].join('\n');

/** Wait for a request. With a wait, give up after it (a random one draws its time first) and go to on_timeout. */
export function expectRequest(step: Of<'expect_request'>, s: ReceiveState): string {
  if (step.method !== 'ACK') s.answering = step.method; // an ACK gets no response
  const { wait_ms: min, max_wait_ms: max } = step;
  const random = min !== undefined && max !== undefined && max > min;
  const wait = `wait_${s.index}`;
  const draw = random ? `${nop([sample(wait, min, max)])}\n` : '';
  const head = `${draw}  <recv${attrs({
    request: step.method,
    optional: step.optional,
    next: step.next,
    timeout: random ? `[$${wait}]` : min,
    ontimeout: min === undefined ? undefined : step.on_timeout,
  })}`;
  return s.captures && step.method === 'INVITE' ? captured(head) : `${head}/>`;
}

/** Stream a WAV (once, or looped until the call ends) or play a pcap's RTP. */
export function playAudio(file: MediaFile, codec: Codec, loop = false): string {
  const exec =
    file.kind === 'wav'
      ? `rtp_stream="${esc(file.path)},${loop ? -1 : 1},${PAYLOAD[codec]}"`
      : `play_pcap_audio="${esc(file.path)}"`;
  return `  <nop>\n    <action>\n      <exec ${exec}/>\n    </action>\n  </nop>`;
}
