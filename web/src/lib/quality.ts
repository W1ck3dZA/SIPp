/** Call quality from VoIPmonitor, as the API reports it on runs and calls. */

/** One direction of a call's audio, as VoIPmonitor measured it. */
export type Stream = {
  mos: number | null;
  packets: number;
  lost: number;
  jitter_avg_ms: number | null;
  jitter_max_ms: number | null;
  codec: number | null;
};
export type RunQuality =
  | {
      status: 'ok';
      captured: number;
      with_audio: number;
      mos_avg: number | null;
      mos_min: number | null;
      poor: number;
      loss_pct: number | null;
      jitter_avg_ms: number | null;
      grades: Record<Grade, number>;
    }
  | { status: 'unavailable' };

/** Calls by their worse direction: good 4.0 and up, fair from 3.6, poor from 3.1, bad below. */
export type Grade = 'good' | 'fair' | 'poor' | 'bad';

type Brief = { mos: number | null; loss_pct: number | null; jitter_avg_ms: number | null };
/** One recorded call in a run's quality list; mos is the worse direction. */
export type QualityCall = {
  id: string;
  call_id: string;
  started: string;
  mos: number | null;
  caller_to_callee: Brief;
  callee_to_caller: Brief;
  last_code: number | null;
  connected_s: number | null;
};
export type QualityList = Extract<RunQuality, { status: 'ok' }> & { calls: QualityCall[] };

/** One second of one direction's audio. */
export type Point = { s: number; packets: number; lost: number; jitter_ms: number | null };
export type Timeline = { seconds: number; caller_to_callee: Point[]; callee_to_caller: Point[] };
export type CallQuality =
  | {
      status: 'captured';
      call_id: string;
      captured_local: string;
      connected_s: number | null;
      last_code: number | null;
      caller_to_callee: Stream;
      callee_to_caller: Stream;
      has_audio: boolean;
      has_pcap: boolean;
    }
  | { status: 'not_captured' }
  | { status: 'unavailable' };
