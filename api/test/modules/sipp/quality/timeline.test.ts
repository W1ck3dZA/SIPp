import { describe, expect, it } from 'vitest';
import { timeline } from '../../../../src/modules/sipp/quality/timeline.js';
import { datagrams } from '../../../../src/modules/sipp/quality/udp.js';
import { pcap, rtpPacket, udpFrame } from './fake-pcap.js';

const CALLER = '10.0.0.1:20400';
const CALLEE = '10.0.0.2:20000';
const INVITE =
  'INVITE sip:1@10.0.0.2 SIP/2.0\r\nContent-Type: application/sdp\r\n\r\nv=0\r\nc=IN IP4 10.0.0.1\r\nm=audio 20400 RTP/AVP 8\r\n';

type Packet = [number, number, Buffer];
const at = (t: number): [number, number] => [Math.floor(t), Math.round((t % 1) * 1e6)];

/** 20 ms packets for `seconds`, skipping the sequence numbers in `drop`, each `late` ms behind schedule. */
function stream(
  from: string,
  to: string,
  seconds: number,
  o: { drop?: number[]; late?: (i: number) => number } = {},
) {
  const out: Packet[] = [];
  for (let i = 0; i < seconds * 50; i++) {
    if (o.drop?.includes(i)) continue;
    const t = 100 + i * 0.02 + (o.late?.(i) ?? 0) / 1000;
    out.push([...at(t), udpFrame(from, to, rtpPacket(i, i * 160))]);
  }
  return out;
}

const sip = datagrams(
  pcap([[99, 0, udpFrame('10.0.0.1:5060', '10.0.0.2:5060', Buffer.from(INVITE))]]),
);

describe('call timeline', () => {
  it('counts packets each second each way, sorted into directions by the caller SDP', () => {
    const rtp = datagrams(pcap([...stream(CALLEE, CALLER, 3), ...stream(CALLER, CALLEE, 2)]));
    const t = timeline(sip, rtp)!;
    expect(t.seconds).toBe(3);
    expect(t.caller_to_callee.map((p) => p.packets)).toEqual([50, 50, 0]);
    expect(t.callee_to_caller.map((p) => p.packets)).toEqual([50, 50, 50]);
    expect(t.caller_to_callee[1]!.jitter_ms).toBe(0);
    expect(t.caller_to_callee[2]!.jitter_ms).toBeNull();
  });

  it('counts gaps in the sequence as lost, in the second they show', () => {
    const rtp = datagrams(pcap(stream(CALLER, CALLEE, 2, { drop: [60, 61, 62] })));
    const t = timeline(sip, rtp)!;
    expect(t.caller_to_callee.map((p) => [p.packets, p.lost])).toEqual([
      [50, 0],
      [47, 3],
    ]);
    expect(t.callee_to_caller).toEqual([]);
  });

  it('shows jitter when packets arrive unevenly', () => {
    const rtp = datagrams(pcap(stream(CALLER, CALLEE, 2, { late: (i) => (i % 2 ? 8 : 0) })));
    const jitter = timeline(sip, rtp)!.caller_to_callee[1]!.jitter_ms!;
    expect(jitter).toBeGreaterThan(5);
    expect(jitter).toBeLessThan(9);
  });

  it('has nothing to say without RTP', () => {
    expect(timeline(sip, [])).toBeNull();
    expect(datagrams(Buffer.from('not a capture'))).toEqual([]);
  });
});
