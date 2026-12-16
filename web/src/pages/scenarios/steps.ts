import type { Step, StepType } from '../../lib/types';

export const STEP_LABEL: Record<StepType, string> = {
  send_request: 'Send request',
  send_response: 'Send response',
  expect_request: 'Wait for request',
  expect_response: 'Wait for response',
  pause: 'Pause',
  play_audio: 'Play audio',
  chance: 'Chance',
  go_to: 'Go to',
  label: 'Label',
};

/** A new step of each type, ready to edit. */
const BLANK: Record<StepType, (media: string, label: string) => Step> = {
  send_request: () => ({ type: 'send_request', method: 'BYE' }),
  send_response: () => ({ type: 'send_response', code: 200 }),
  expect_request: () => ({ type: 'expect_request', method: 'BYE' }),
  expect_response: () => ({ type: 'expect_response', code: 200 }),
  pause: () => ({ type: 'pause', ms: 1000 }),
  play_audio: (media) => ({ type: 'play_audio', media }),
  chance: (_media, label) => ({ type: 'chance', percent: 50, next: label }),
  go_to: (_media, label) => ({ type: 'go_to', next: label }),
  label: () => ({ type: 'label', id: 'here' }),
};

export const blank = (type: StepType, media = '', label = ''): Step => BLANK[type](media, label);

export const move = <T>(list: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
};
