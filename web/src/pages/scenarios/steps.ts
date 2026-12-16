import type { Step, StepType } from '../../lib/types';

export const STEP_LABEL: Record<StepType, string> = {
  send_request: 'Send request',
  send_response: 'Send response',
  expect_request: 'Wait for request',
  expect_response: 'Wait for response',
  pause: 'Pause',
  play_audio: 'Play audio',
  label: 'Label',
};

/** A new step of each type, ready to edit. */
export function blank(type: StepType, mediaName = ''): Step {
  switch (type) {
    case 'send_request':
      return { type, method: 'BYE' };
    case 'send_response':
      return { type, code: 200 };
    case 'expect_request':
      return { type, method: 'BYE' };
    case 'expect_response':
      return { type, code: 200 };
    case 'pause':
      return { type, ms: 1000 };
    case 'play_audio':
      return { type, media: mediaName };
    case 'label':
      return { type, id: 'here' };
  }
}

export const move = <T>(list: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
};
