/** A little-endian microsecond pcap with one packet per [seconds, micros, payload]. */
export function pcap(packets: [number, number, string | Buffer][], linktype = 1): Buffer {
  const head = Buffer.alloc(24);
  head.writeUInt32LE(0xa1b2c3d4, 0);
  head.writeUInt16LE(2, 4);
  head.writeUInt16LE(4, 6);
  head.writeUInt32LE(65535, 16);
  head.writeUInt32LE(linktype, 20);
  const records = packets.map(([s, us, text]) => {
    const data = typeof text === 'string' ? Buffer.from(text) : text;
    const rec = Buffer.alloc(16);
    rec.writeUInt32LE(s, 0);
    rec.writeUInt32LE(us, 4);
    rec.writeUInt32LE(data.length, 8);
    rec.writeUInt32LE(data.length, 12);
    return Buffer.concat([rec, data]);
  });
  return Buffer.concat([head, ...records]);
}

/** An Ethernet frame carrying IPv4 UDP from a.b.c.d:port to a.b.c.d:port. */
export function udpFrame(src: string, dst: string, payload: Buffer): Buffer {
  const [sip, sport] = src.split(':') as [string, string];
  const [dip, dport] = dst.split(':') as [string, string];
  const eth = Buffer.alloc(14);
  eth.writeUInt16BE(0x0800, 12);
  const ip = Buffer.alloc(20);
  ip[0] = 0x45;
  ip.writeUInt16BE(28 + payload.length, 2);
  ip[9] = 17;
  Buffer.from(sip.split('.').map(Number)).copy(ip, 12);
  Buffer.from(dip.split('.').map(Number)).copy(ip, 16);
  const udp = Buffer.alloc(8);
  udp.writeUInt16BE(Number(sport), 0);
  udp.writeUInt16BE(Number(dport), 2);
  udp.writeUInt16BE(8 + payload.length, 4);
  return Buffer.concat([eth, ip, udp, payload]);
}

/** An RTP header and 160 bytes of PCMA. */
export function rtpPacket(seq: number, ts: number, pt = 8): Buffer {
  const b = Buffer.alloc(172);
  b[0] = 0x80;
  b[1] = pt;
  b.writeUInt16BE(seq, 2);
  b.writeUInt32BE(ts, 4);
  b.writeUInt32BE(0x1234, 8);
  return b;
}
