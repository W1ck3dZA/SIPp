/** Which side of the call a scenario plays: uac places calls, uas answers them. */
export type Role = 'uac' | 'uas';
export type Codec = 'pcma' | 'pcmu';
/** steps: built in the step editor and compiled to XML. xml: written by hand (or imported). */
export type Mode = 'steps' | 'xml';

export const REQUEST_METHODS = [
  'INVITE',
  'ACK',
  'BYE',
  'CANCEL',
  'OPTIONS',
  'INFO',
  'UPDATE',
  'REGISTER',
] as const;
export type Method = (typeof REQUEST_METHODS)[number];

export type Step =
  | {
      type: 'send_request';
      method: Method;
      sdp?: boolean;
      same_transaction?: boolean;
      /** Answer the last 401 or 407 with an Authorization header (SIP digest). */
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
      /** Wait this long (a random time up to max_wait_ms when set), then go to on_timeout; without it, the call fails. */
      wait_ms?: number;
      max_wait_ms?: number;
      on_timeout?: string;
    }
  | { type: 'pause'; ms: number; max_ms?: number }
  /** loop: play the file again and again until the call ends. */
  | { type: 'play_audio'; media: string; loop?: boolean }
  /** In this share of calls (0.1 to 100 percent), go to the label; otherwise carry on. */
  | { type: 'chance'; percent: number; next: string }
  | { type: 'go_to'; next: string }
  | { type: 'label'; id: string };

export type StepType = Step['type'];

export type Scenario = {
  id: string;
  name: string;
  role: Role;
  description: string;
  mode: Mode;
  codec: Codec;
  steps: Step[];
  /** In xml mode, what was written; in steps mode, compiled from the steps. */
  xml: string;
  created: string;
  updated: string;
};

export type ScenarioInput = Pick<
  Scenario,
  'name' | 'role' | 'description' | 'mode' | 'codec' | 'steps' | 'xml'
>;

export type ScenarioSummary = Pick<
  Scenario,
  'id' | 'name' | 'role' | 'mode' | 'description' | 'updated'
> & {
  step_count: number;
};
