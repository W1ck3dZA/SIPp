import type { Template } from './templates.js';
import type { Step } from './types.js';

/** A final failure: the response, then the caller's ACK, then the end. */
const fail = (label: string, code: number): Step[] => [
  { type: 'label', id: label },
  { type: 'send_response', code },
  { type: 'expect_request', method: 'ACK' },
  { type: 'go_to', next: 'done' },
];

/**
 * Behaves like the carrier call simulator: 40% of calls answered, the rest fail at random
 * (486 busy, 603 rejected, 503 congestion at 12% each; 480 no answer or absent at 24%).
 * Answered calls ring for 1.2 to 2.2 s, stay silent 5 s, then play audio until a talk time of 32 to 52 s
 * (42 s plus or minus 10) ends them, unless the caller hangs up first.
 * The chances are of the calls still left: 20% of the 60% not answered is 12% of all calls.
 */
export const CARRIER_SIMULATOR: Template = {
  name: 'Carrier simulator',
  role: 'uas',
  added: '2026-12-16',
  description:
    'Answers 40% of calls after 1 to 2 seconds and hangs up 32 to 52 seconds later; the rest get busy, rejected, congestion or unavailable, like the carrier call simulator.',
  steps: [
    { type: 'expect_request', method: 'INVITE' },
    { type: 'send_response', code: 100 },
    { type: 'chance', percent: 40, next: 'answer' },
    { type: 'chance', percent: 20, next: 'busy' },
    { type: 'chance', percent: 25, next: 'rejected' },
    { type: 'chance', percent: 33.3, next: 'congestion' },
    { type: 'send_response', code: 480 },
    { type: 'expect_request', method: 'ACK' },
    { type: 'go_to', next: 'done' },
    ...fail('busy', 486),
    ...fail('rejected', 603),
    ...fail('congestion', 503),
    { type: 'label', id: 'answer' },
    { type: 'send_response', code: 180 },
    { type: 'pause', ms: 1200, max_ms: 2200 },
    { type: 'send_response', code: 200, sdp: true },
    { type: 'expect_request', method: 'ACK' },
    // 5 s of silence: a caller who hangs up now is answered below
    { type: 'expect_request', method: 'BYE', wait_ms: 5000, on_timeout: 'speak' },
    { type: 'label', id: 'caller_hung_up' },
    { type: 'send_response', code: 200 },
    { type: 'go_to', next: 'done' },
    { type: 'label', id: 'speak' },
    { type: 'play_audio', media: 'g711a-client.wav', loop: true },
    {
      type: 'expect_request',
      method: 'BYE',
      wait_ms: 27000,
      max_wait_ms: 47000,
      on_timeout: 'hang_up',
    },
    { type: 'go_to', next: 'caller_hung_up' },
    { type: 'label', id: 'hang_up' },
    { type: 'send_request', method: 'BYE' },
    { type: 'expect_response', code: 200 },
    { type: 'label', id: 'done' },
  ],
};
