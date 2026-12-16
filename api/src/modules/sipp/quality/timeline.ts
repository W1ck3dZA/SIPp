import type { Datagram } from './udp.js';

/** One second of one direction's audio. */
export type Point = { s: number; packets: number; lost: number; jitter_ms: number | null };

/** A call's audio second by second, each way, worked out from its RTP the way RFC 3550 describes. */
export type Timeline = { seconds: number; caller_to_callee: Point[]; callee_to_caller: Point[] };

type Rtp = { t: number; seq: number; ts: number; audio: boolean };

/** G.711, G.722 and G.729 all run an 8 kHz RTP clock. */
const CLOCK = 8000;

/** RTP version 2, and not RTCP (whose packet types 200-204 sit where RTP's marker and payload type are). */
function rtp(d: Datagram): Rtp | null {
  const b = d.data;
  if (b.length < 12 || b[0]! >> 6 !== 2 || (b[1]! >= 200 && b[1]! <= 204)) return null;
  const pt = b[1]! & 0x7f;
  return { t: d.t, seq: b.readUInt16BE(2), ts: b.readUInt32BE(4), audio: pt < 96 };
}

/** The address the caller offered for its audio, from the first INVITE's SDP. */
export function callerMedia(sip: Datagram[]): string | null {
  for (const d of sip) {
    const text = d.data.toString('latin1');
    if (!text.startsWith('INVITE ')) continue;
    const ip = text.match(/^c=IN IP4 (\S+)/m)?.[1];
    const port = text.match(/^m=audio (\d+)/m)?.[1];
    if (ip && port) return `${ip}:${port}`;
  }
  return null;
}

/** RTP grouped by source and destination, largest first. */
function streams(rtpData: Datagram[]) {
  const by = new Map<string, { src: string; dst: string; packets: Rtp[] }>();
  for (const d of rtpData) {
    const r = rtp(d);
    if (!r) continue;
    const key = `${d.src}>${d.dst}`;
    if (!by.has(key)) by.set(key, { src: d.src, dst: d.dst, packets: [] });
    by.get(key)!.packets.push(r);
  }
  return [...by.values()].sort((a, b) => b.packets.length - a.packets.length);
}

/** Packets, sequence gaps and running jitter, bucketed by whole seconds from t0. */
export function perSecond(packets: Rtp[], t0: number, seconds: number): Point[] {
  const points: Point[] = Array.from({ length: seconds }, (_, s) => ({
    s,
    packets: 0,
    lost: 0,
    jitter_ms: null,
  }));
  let last: Rtp | null = null;
  let jitter = 0;
  for (const p of [...packets].sort((a, b) => a.t - b.t)) {
    const point = points[Math.min(seconds - 1, Math.max(0, Math.floor(p.t - t0)))]!;
    point.packets += 1;
    const gap = last ? (p.seq - last.seq + 65536) % 65536 : 1;
    if (gap === 0 || gap > 3000) continue; // a duplicate, or late and out of order
    point.lost += gap - 1;
    if (last && p.audio && last.audio) {
      const d = (p.t - last.t) * CLOCK - (((p.ts - last.ts) | 0) as number);
      jitter += (Math.abs(d) - jitter) / 16;
      point.jitter_ms = Math.round((jitter / CLOCK) * 1e5) / 100;
    }
    last = p;
  }
  return points;
}

/** The call's two largest RTP streams, sorted into directions by the caller's SDP offer. */
export function timeline(sip: Datagram[], rtpData: Datagram[]): Timeline | null {
  const [a, b] = streams(rtpData);
  if (!a) return null;
  const caller = callerMedia(sip);
  const fromCaller = (s: typeof a) => (caller ? s.src === caller || s.dst !== caller : s === a);
  const up = [a, b].find((s) => s && fromCaller(s));
  const down = [a, b].find((s) => s && s !== up);
  const all = [...(up?.packets ?? []), ...(down?.packets ?? [])];
  const t0 = all.reduce((m, p) => Math.min(m, p.t), Infinity);
  const end = all.reduce((m, p) => Math.max(m, p.t), -Infinity);
  const seconds = Math.max(1, Math.ceil(end - t0));
  return {
    seconds,
    caller_to_callee: up ? perSecond(up.packets, t0, seconds) : [],
    callee_to_caller: down ? perSecond(down.packets, t0, seconds) : [],
  };
}
