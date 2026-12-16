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
    }
  | { status: 'unavailable' };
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
