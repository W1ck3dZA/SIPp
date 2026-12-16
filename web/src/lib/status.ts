import type { RunStatus } from './types';

/** How each run status reads, and its status colour. Never shown as the raw state name. */
export const RUN_STATUS: Record<RunStatus, { label: string; st: string }> = {
  running: { label: 'Running', st: 'st-in' },
  stopping: { label: 'Stopping', st: 'st-wa' },
  passed: { label: 'Passed', st: 'st-ok' },
  failed_calls: { label: 'Calls failed', st: 'st-bd' },
  stopped: { label: 'Stopped', st: 'st-mu' },
  error: { label: 'Error', st: 'st-bd' },
  interrupted: { label: 'Interrupted', st: 'st-wa' },
};

export const isLive = (s: RunStatus) => s === 'running' || s === 'stopping';

export const ROLE_LABEL = { uac: 'Calls out', uas: 'Answers' } as const;
