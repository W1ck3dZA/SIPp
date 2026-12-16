import { CARRIER_SIMULATOR } from './simulator.js';
import type { Role, Step } from './types.js';

export type Template = {
  name: string;
  role: Role;
  description: string;
  steps: Step[];
  /** When a template came after the first release: installs from before the seed record get only these. */
  added?: string;
};

const ringing: Step[] = [
  { type: 'expect_response', code: 100, optional: true },
  { type: 'expect_response', code: 180, optional: true },
  { type: 'expect_response', code: 183, optional: true },
];
const answered: Step[] = [
  { type: 'send_request', method: 'INVITE', sdp: true },
  ...ringing,
  { type: 'expect_response', code: 200 },
  { type: 'send_request', method: 'ACK' },
];
const hangUp: Step[] = [
  { type: 'send_request', method: 'BYE' },
  { type: 'expect_response', code: 200 },
];
const EXPIRES = 'Expires: 300';
/** A 401 or a 407 may come back: take whichever arrives, then answer it. */
const challenge = (label: string): Step[] => [
  { type: 'expect_response', code: 401, optional: true, next: label },
  { type: 'expect_response', code: 407 },
  { type: 'label', id: label },
];
const answer: Step[] = [
  { type: 'expect_request', method: 'INVITE' },
  { type: 'send_response', code: 100 },
  { type: 'send_response', code: 180 },
  { type: 'pause', ms: 1000, max_ms: 3000 },
  { type: 'send_response', code: 200, sdp: true },
  { type: 'expect_request', method: 'ACK' },
];
const theyHangUp: Step[] = [
  { type: 'expect_request', method: 'BYE' },
  { type: 'send_response', code: 200 },
];

/** The scenarios every new install starts with. People copy and change them rather than starting blank. */
export const TEMPLATES: Template[] = [
  {
    name: 'Call, play audio, hang up',
    role: 'uac',
    description:
      'Places a call, plays the client recording for 10 seconds once answered, then hangs up.',
    steps: [
      ...answered,
      { type: 'play_audio', media: 'g711a-client.wav' },
      { type: 'pause', ms: 10000 },
      ...hangUp,
    ],
  },
  {
    name: 'Call and wait for the other side to hang up',
    role: 'uac',
    description: 'Places a call, plays the agent recording, and waits for the far end to send BYE.',
    steps: [...answered, { type: 'play_audio', media: 'g711a-agent.wav' }, ...theyHangUp],
  },
  {
    name: 'Call and expect busy',
    role: 'uac',
    description: 'Places a call that should be rejected with 486 Busy Here, and acknowledges it.',
    steps: [
      { type: 'send_request', method: 'INVITE', sdp: true },
      ...ringing,
      { type: 'expect_response', code: 486 },
      { type: 'send_request', method: 'ACK', same_transaction: true },
    ],
  },
  {
    name: 'OPTIONS ping',
    role: 'uac',
    description: 'Sends OPTIONS and expects 200 OK: a quick check that a host answers SIP.',
    steps: [
      { type: 'send_request', method: 'OPTIONS' },
      { type: 'expect_response', code: 200 },
    ],
  },
  {
    name: 'Register with digest auth',
    role: 'uac',
    description:
      'Registers the login chosen for the run for 5 minutes, answering the 401 or 407 challenge.',
    steps: [
      { type: 'send_request', method: 'REGISTER', headers: EXPIRES },
      ...challenge('challenged'),
      { type: 'send_request', method: 'REGISTER', auth: true, headers: EXPIRES },
      { type: 'expect_response', code: 200 },
    ],
  },
  {
    name: 'Call with digest auth',
    role: 'uac',
    description:
      'Places a call, answers the 401 or 407 challenge with the run’s login, plays the client recording for 10 seconds, then hangs up.',
    steps: [
      { type: 'send_request', method: 'INVITE', sdp: true },
      { type: 'expect_response', code: 100, optional: true },
      ...challenge('challenged'),
      { type: 'send_request', method: 'ACK', same_transaction: true },
      { type: 'send_request', method: 'INVITE', sdp: true, auth: true },
      ...ringing,
      { type: 'expect_response', code: 200 },
      { type: 'send_request', method: 'ACK' },
      { type: 'play_audio', media: 'g711a-client.wav' },
      { type: 'pause', ms: 10000 },
      ...hangUp,
    ],
  },
  {
    name: 'Answer and play audio',
    role: 'uas',
    description:
      'Rings for 1 to 3 seconds, answers, plays the client recording, and waits for the caller to hang up.',
    steps: [...answer, { type: 'play_audio', media: 'g711a-client.wav' }, ...theyHangUp],
  },
  {
    name: 'Answer and hang up after 10 seconds',
    role: 'uas',
    description: 'Answers, plays the greeting, and sends BYE itself after 10 seconds.',
    steps: [
      ...answer,
      { type: 'play_audio', media: 'g711a-greeting.wav' },
      { type: 'pause', ms: 10000 },
      { type: 'send_request', method: 'BYE' },
      { type: 'expect_response', code: 200 },
    ],
  },
  {
    name: 'Reject as busy',
    role: 'uas',
    description: 'Answers every call with 486 Busy Here.',
    steps: [
      { type: 'expect_request', method: 'INVITE' },
      { type: 'send_response', code: 100 },
      { type: 'send_response', code: 486 },
      { type: 'expect_request', method: 'ACK' },
    ],
  },
  CARRIER_SIMULATOR,
];
