import { readPcap } from './pcap.js';

/** One UDP datagram from a capture: when it was seen, where it went, and its payload. */
export type Datagram = { t: number; src: string; dst: string; data: Buffer };

/** Bytes before the IP header for each link type VoIPmonitor may write. */
const LINK_HEADER: Record<number, number> = { 1: 14, 101: 0, 113: 16, 276: 20 };
const NANO = 0xa1b23c4d;

function ipv4(p: Buffer, at: number) {
  if (p[at + 9] !== 17) return null; // UDP only
  const addr = (o: number) => [...p.subarray(o, o + 4)].join('.');
  return { src: addr(at + 12), dst: addr(at + 16), udp: at + (p[at]! & 0x0f) * 4 };
}

function ipv6(p: Buffer, at: number) {
  if (p[at + 6] !== 17) return null; // UDP with no extension headers
  const hex = (o: number) =>
    p
      .subarray(o, o + 16)
      .toString('hex')
      .replace(/(.{4})(?!$)/g, '$1:');
  return { src: `[${hex(at + 8)}]`, dst: `[${hex(at + 24)}]`, udp: at + 40 };
}

/** One record as a UDP datagram, or null for anything else. */
function datagram(r: Buffer, linktype: number, skip: number, div: number): Datagram | null {
  const p = r.subarray(16);
  const at = linktype === 1 && p.length > 14 && p.readUInt16BE(12) === 0x8100 ? skip + 4 : skip; // VLAN tag
  if (p.length < at + 28) return null;
  const version = p[at]! >> 4;
  const ip = version === 4 ? ipv4(p, at) : version === 6 ? ipv6(p, at) : null;
  if (!ip || p.length < ip.udp + 8) return null;
  return {
    t: r.readUInt32LE(0) + r.readUInt32LE(4) / div,
    src: `${ip.src}:${p.readUInt16BE(ip.udp)}`,
    dst: `${ip.dst}:${p.readUInt16BE(ip.udp + 2)}`,
    data: p.subarray(ip.udp + 8, ip.udp + p.readUInt16BE(ip.udp + 4)),
  };
}

/** The UDP datagrams in a pcap; anything else (TCP, fragments, unknown links) is skipped. */
export function datagrams(buf: Buffer): Datagram[] {
  const cap = readPcap(buf);
  const skip = cap ? LINK_HEADER[cap.linktype] : undefined;
  if (!cap || skip === undefined) return [];
  const div = cap.magic === NANO ? 1e9 : 1e6;
  return cap.records
    .map((r) => datagram(r, cap.linktype, skip, div))
    .filter((d): d is Datagram => d !== null);
}
