import type { Codec } from '../types.js';

export const PAYLOAD: Record<Codec, number> = { pcma: 8, pcmu: 0 };
const NAME: Record<Codec, string> = { pcma: 'PCMA', pcmu: 'PCMU' };

/**
 * [rtpstream_audio_port] gives each call its own RTP port from the run's range, so a sniffer can tell calls apart.
 * Playing a pcap sends from the run's one [media_port], so scenarios with a pcap keep that.
 */
export type MediaPort = '[rtpstream_audio_port]' | '[media_port]';

/** An SDP body for one audio stream with telephone-event. SIPp fills in the addresses and ports. */
export function sdp(codec: Codec, port: MediaPort = '[rtpstream_audio_port]'): string[] {
  const pt = PAYLOAD[codec];
  return [
    'v=0',
    'o=ladder 53655765 2353687637 IN IP[local_ip_type] [local_ip]',
    's=-',
    'c=IN IP[media_ip_type] [media_ip]',
    't=0 0',
    `m=audio ${port} RTP/AVP ${pt} 101`,
    `a=rtpmap:${pt} ${NAME[codec]}/8000`,
    'a=rtpmap:101 telephone-event/8000',
    'a=fmtp:101 0-15',
    'a=ptime:20',
    'a=sendrecv',
  ];
}
