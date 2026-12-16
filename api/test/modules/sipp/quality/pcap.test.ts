import { describe, expect, it } from 'vitest';
import { mergePcaps, readPcap } from '../../../../src/modules/sipp/quality/pcap.js';
import { pcap } from './fake-pcap.js';

const payloads = (buf: Buffer) => readPcap(buf)!.records.map((r) => r.subarray(16).toString());

describe('pcap merge', () => {
  it('interleaves SIP and RTP packets by time under one header', () => {
    const sip = pcap([
      [10, 0, 'INVITE'],
      [10, 500, '200'],
      [20, 0, 'BYE'],
    ]);
    const rtp = pcap([
      [10, 600, 'rtp1'],
      [15, 0, 'rtp2'],
    ]);
    const merged = mergePcaps([sip, rtp])!;
    expect(merged.subarray(0, 24)).toEqual(sip.subarray(0, 24));
    expect(payloads(merged)).toEqual(['INVITE', '200', 'rtp1', 'rtp2', 'BYE']);
  });

  it('leaves out files that are not plain pcap or have another link type', () => {
    const sip = pcap([[1, 0, 'INVITE']]);
    const packed = Buffer.concat([Buffer.from([0x9a, 0x4f, 0x5a, 0x4c]), Buffer.alloc(40)]);
    const other = pcap([[2, 0, 'cooked']], 113);
    expect(payloads(mergePcaps([sip, packed, other])!)).toEqual(['INVITE']);
    expect(mergePcaps([packed])).toBeNull();
  });

  it('keeps the whole packets of a capture cut short', () => {
    const full = pcap([
      [1, 0, 'one'],
      [2, 0, 'two'],
    ]);
    expect(payloads(full.subarray(0, full.length - 2))).toEqual(['one']);
  });
});
