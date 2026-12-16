/** One direction of a call's audio, as VoIPmonitor measured it at the sniffer. */
export type Stream = {
  /** The lowest MOS seen during the call, 1.0 to 4.5. Null when the stream carried no audio. */
  mos: number | null;
  packets: number;
  lost: number;
  /** Average jitter in milliseconds. */
  jitter_avg_ms: number | null;
  jitter_max_ms: number | null;
  codec: number | null;
};

/** What VoIPmonitor recorded for one call: quality each way, and which files it kept. */
export type CallQuality = {
  call_id: string;
  /** When the sniffer saw the INVITE, in the sniffer's local time (VoIPmonitor stores no zone). */
  captured_local: string;
  connected_s: number | null;
  last_code: number | null;
  caller_to_callee: Stream;
  callee_to_caller: Stream;
  has_audio: boolean;
  has_pcap: boolean;
};

/** A quality summary for a run's calls. */
export type RunQuality = {
  captured: number;
  /** Calls that carried audio, with their MOS. */
  with_audio: number;
  mos_avg: number | null;
  mos_min: number | null;
  /** Calls whose worse direction scored under 3.6, the point where people start to notice. */
  poor: number;
  /** Lost packets as a share of all packets sent, both ways, across the run. */
  loss_pct: number | null;
  jitter_avg_ms: number | null;
  /** Calls by their worse direction: good 4.0 and up, fair from 3.6, poor from 3.1, bad below. */
  grades: Record<Grade, number>;
};

export type Grade = 'good' | 'fair' | 'poor' | 'bad';

/** A call in a run's quality list. mos is the worse direction. */
export type QualityCall = {
  id: string;
  call_id: string;
  started: string;
  mos: number | null;
  caller_to_callee: StreamBrief;
  callee_to_caller: StreamBrief;
  last_code: number | null;
  connected_s: number | null;
};
type StreamBrief = { mos: number | null; loss_pct: number | null; jitter_avg_ms: number | null };

/** A CDR row as the repository reads it; dir is YYYY-MM-DD/HH/MM under the spool. */
export type CdrRow = Omit<CallQuality, 'has_audio' | 'has_pcap'> & { dir: string };

/** Where CDRs come from: VoIPmonitor's database, or a fake in tests. */
export type CdrSource = {
  find(callIds: string[], from: Date, to: Date): Promise<CdrRow[]>;
  close(): Promise<void>;
};

/** On a run: null when capture is off; unavailable when VoIPmonitor's database could not be read. */
export type RunQualityView = ({ status: 'ok' } & RunQuality) | { status: 'unavailable' } | null;

/** On a call: null when capture is off. */
export type CallQualityView =
  | ({ status: 'captured' } & CallQuality)
  | { status: 'not_captured' }
  | { status: 'unavailable' }
  | null;
