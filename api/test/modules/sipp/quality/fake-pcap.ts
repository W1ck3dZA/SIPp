/** A little-endian microsecond pcap with one packet per [seconds, micros, payload]. */
export function pcap(packets: [number, number, string][], linktype = 1): Buffer {
  const head = Buffer.alloc(24);
  head.writeUInt32LE(0xa1b2c3d4, 0);
  head.writeUInt16LE(2, 4);
  head.writeUInt16LE(4, 6);
  head.writeUInt32LE(65535, 16);
  head.writeUInt32LE(linktype, 20);
  const records = packets.map(([s, us, text]) => {
    const data = Buffer.from(text);
    const rec = Buffer.alloc(16);
    rec.writeUInt32LE(s, 0);
    rec.writeUInt32LE(us, 4);
    rec.writeUInt32LE(data.length, 8);
    rec.writeUInt32LE(data.length, 12);
    return Buffer.concat([rec, data]);
  });
  return Buffer.concat([head, ...records]);
}
