export type Transport = 'udp' | 'tcp' | 'tls';

/** A calling run: SIPp places calls to a host. */
export type CallSettings = {
  transport: Transport;
  target_host: string;
  target_port: number;
  number: string;
  caller: string;
  rate: number;
  total_calls: number;
  max_concurrent: number;
  max_duration_s: number;
  /** The SIP domain in request URIs and To (and From); empty means the target host and port. */
  domain?: string;
  /** A saved login for digest auth, with its name and username kept as they were when the run started. */
  credential_id?: string | null;
  credential_name?: string;
  auth_user?: string;
  /** A list used one row per call, kept as it was when the run started. */
  list_id?: string | null;
  list_order?: ListOrder;
  list_name?: string;
  list_columns?: string[];
  list_rows?: number;
};

export type ListOrder = 'sequential' | 'random';

/** An answering run: SIPp listens on a port and answers what arrives, until stopped or the limit is reached. */
export type AnswerSettings = {
  transport: Transport;
  listen_port: number;
  total_calls: number;
  max_duration_s: number;
};

export type Settings = CallSettings | AnswerSettings;

/**
 * running and stopping are live. passed: every call succeeded. failed_calls: SIPp finished and some calls failed.
 * stopped: someone stopped it. error: SIPp could not start or crashed. interrupted: the service restarted mid-run.
 */
export type RunStatus =
  'running' | 'stopping' | 'passed' | 'failed_calls' | 'stopped' | 'error' | 'interrupted';

export type Run = {
  id: string;
  scenario_id: string;
  scenario_name: string;
  role: 'uac' | 'uas';
  status: RunStatus;
  settings: Settings;
  user_id: string;
  user_name: string;
  slot: number;
  created: string;
  ended: string | null;
  exit_code: number | null;
  error: string | null;
};

export const LIVE: RunStatus[] = ['running', 'stopping'];
