/** Classic pcap, little-endian, as VoIPmonitor writes it: microsecond or nanosecond timestamps. */
const MAGICS = new Set([0xa1b2c3d4, 0xa1b23c4d]);
const HEADER = 24;
const RECORD = 16;

type Capture = { header: Buffer; magic: number; linktype: number; records: Buffer[] };

/** The file's header and packet records, or null when it is not a plain little-endian pcap (an LZO-packed one, say). */
export function readPcap(buf: Buffer): Capture | null {
  if (buf.length < HEADER) return null;
  const magic = buf.readUInt32LE(0);
  if (!MAGICS.has(magic)) return null;
  const records: Buffer[] = [];
  let at = HEADER;
  while (at + RECORD <= buf.length) {
    const end = at + RECORD + buf.readUInt32LE(at + 8);
    if (end > buf.length) break; // a capture cut short mid-packet: keep what is whole
    records.push(buf.subarray(at, end));
    at = end;
  }
  return { header: buf.subarray(0, HEADER), magic, linktype: buf.readUInt32LE(20), records };
}

/** Seconds then the fraction, which compare the same way for both timestamp kinds. */
const stamp = (r: Buffer) => r.readUInt32LE(0) * 1e9 + r.readUInt32LE(4);

/**
 * One capture from several, packets in time order, so a call's SIP and RTP open together in Wireshark. Files that
 * are not plain pcap, or differ in link type or timestamp kind from the first, are left out.
 */
export function mergePcaps(files: Buffer[]): Buffer | null {
  const caps = files.map(readPcap).filter((c): c is Capture => c !== null);
  const first = caps[0];
  if (!first) return null;
  const same = caps.filter((c) => c.magic === first.magic && c.linktype === first.linktype);
  const records = same.flatMap((c) => c.records).sort((a, b) => stamp(a) - stamp(b));
  return Buffer.concat([first.header, ...records]);
}
