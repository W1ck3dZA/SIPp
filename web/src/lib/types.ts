import type { CallQuality, RunQuality } from './quality';

export type { CallQuality, RunQuality, Stream } from './quality';
export type Role = 'uac' | 'uas';
export type Codec = 'pcma' | 'pcmu';
export type Mode = 'steps' | 'xml';
export const METHODS = [
  'INVITE',
  'ACK',
  'BYE',
  'CANCEL',
  'OPTIONS',
  'INFO',
  'UPDATE',
  'REGISTER',
] as const;
export type Method = (typeof METHODS)[number];

export type Step =
  | {
      type: 'send_request';
      method: Method;
      sdp?: boolean;
      same_transaction?: boolean;
      auth?: boolean;
      headers?: string;
    }
  | { type: 'send_response'; code: number; reason?: string; sdp?: boolean; headers?: string }
  | { type: 'expect_response'; code: number; optional?: boolean; next?: string }
  | {
      type: 'expect_request';
      method: Method;
      optional?: boolean;
      next?: string;
      wait_ms?: number;
      max_wait_ms?: number;
      on_timeout?: string;
    }
  | { type: 'pause'; ms: number; max_ms?: number }
  | { type: 'play_audio'; media: string; loop?: boolean }
  | { type: 'chance'; percent: number; next: string }
  | { type: 'go_to'; next: string }
  | { type: 'label'; id: string };
export type StepType = Step['type'];

export type ScenarioSummary = {
  id: string;
  name: string;
  role: Role;
  mode: Mode;
  description: string;
  updated: string;
  step_count: number;
};
export type Scenario = Omit<ScenarioSummary, 'step_count'> & {
  codec: Codec;
  steps: Step[];
  xml: string;
  created: string;
};
export type ScenarioInput = Pick<
  Scenario,
  'name' | 'role' | 'description' | 'mode' | 'codec' | 'steps' | 'xml'
>;

export type Media = {
  id: string;
  name: string;
  kind: 'wav' | 'pcap';
  size: number;
  created: string;
};

/** A SIP digest login; the password itself never comes back from the API. */
export type Credential = {
  id: string;
  name: string;
  username: string;
  password_hint: string;
  created: string;
  updated: string;
};

/** A CSV list SIPp uses one row per call. */
export type CallList = {
  id: string;
  name: string;
  columns: string[];
  row_count: number;
  created: string;
  updated: string;
};
export type ListDetail = CallList & { preview: string[][] };

export type Transport = 'udp' | 'tcp' | 'tls';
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
  domain?: string;
  credential_id?: string | null;
  credential_name?: string;
  auth_user?: string;
  list_id?: string | null;
  list_order?: ListOrder;
  list_name?: string;
  list_columns?: string[];
  list_rows?: number;
};
export type ListOrder = 'sequential' | 'random';
export type AnswerSettings = {
  transport: Transport;
  listen_port: number;
  total_calls: number;
  max_duration_s: number;
};

export type RunStatus =
  'running' | 'stopping' | 'passed' | 'failed_calls' | 'stopped' | 'error' | 'interrupted';
export type Run = {
  id: string;
  scenario_id: string;
  scenario_name: string;
  role: Role;
  status: RunStatus;
  settings: CallSettings | AnswerSettings;
  user_id: string;
  user_name: string;
  slot: number;
  created: string;
  ended: string | null;
  exit_code: number | null;
  error: string | null;
};
export type RunStats = {
  elapsed_s: number;
  created: number;
  current: number;
  successful: number;
  failed: number;
  call_rate: number;
  retransmissions: number;
  response_time_ms: number;
  call_length_ms: number;
  failures: Record<string, number>;
};
export type RunDetail = Run & {
  stats: RunStats | null;
  codes: Record<string, number>;
  call_count: number;
  /** Out-of-call OPTIONS (and INFO, NOTIFY, UPDATE) answered with 200, outside the calls. */
  pings_answered: number;
  command: string;
  /** Null when VoIPmonitor is not set up. */
  quality: RunQuality | null;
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
export type SipMessage = {
  time: string;
  offset_ms: number;
  direction: 'sent' | 'received';
  transport: string;
  first_line: string;
  text: string;
};
export type CallDetail = CallSummary & { messages: SipMessage[]; quality: CallQuality | null };
export type RunLogs = { output: string; errors: string; scenario: string };

export type Limits = {
  max_rate: number;
  max_calls: number;
  max_concurrent: number;
  max_duration_s: number;
  max_parallel_runs: number;
  sip_port_base: number;
};

export type PrivLevel = 'admin' | 'user';
export type User = {
  id: string;
  email: string;
  name: string;
  priv_level: PrivLevel;
  created: string;
  updated: string;
};
export type Identity = { account_id: string; user_id: string; priv_level: PrivLevel; name: string };
