import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergePcaps } from './pcap.js';
import { timeline, type Timeline } from './timeline.js';
import { datagrams } from './udp.js';
import type { CallQuality, CdrRow } from './types.js';

/** A Call-ID is free text: refuse anything that could step outside the spool. */
const safe = (callId: string) =>
  callId !== '' && !/[/\\\0]/.test(callId) && !callId.startsWith('.');

/** VoIPmonitor's spool: YYYY-MM-DD/HH/MM/{SIP,RTP,AUDIO}/<Call-ID>.{pcap,wav}, in the sniffer's local time. */
export function spoolFiles(root: string) {
  const path = (row: CdrRow, kind: 'SIP' | 'RTP' | 'AUDIO') =>
    safe(row.call_id)
      ? join(root, row.dir, kind, `${row.call_id}.${kind === 'AUDIO' ? 'wav' : 'pcap'}`)
      : null;
  const found = (p: string | null) => (p && existsSync(p) ? p : null);

  return {
    audio: (row: CdrRow) => found(path(row, 'AUDIO')),

    /** The row as the API shows it: without its folder, with which files exist. */
    describe(row: CdrRow): CallQuality {
      const { dir, ...rest } = row;
      void dir;
      return {
        ...rest,
        has_audio: found(path(row, 'AUDIO')) !== null,
        has_pcap: found(path(row, 'SIP')) !== null,
      };
    },

    /** The call's audio second by second, each way; null when its RTP was not kept. */
    timeline(row: CdrRow): Timeline | null {
      const sip = found(path(row, 'SIP'));
      const rtp = found(path(row, 'RTP'));
      if (!rtp) return null;
      return timeline(sip ? datagrams(readFileSync(sip)) : [], datagrams(readFileSync(rtp)));
    },

    /** The call's SIP and RTP in one capture; the SIP alone when the RTP is missing or not plain pcap. */
    pcap(row: CdrRow): Buffer | null {
      const sip = found(path(row, 'SIP'));
      if (!sip) return null;
      const rtp = found(path(row, 'RTP'));
      const parts = [readFileSync(sip), ...(rtp ? [readFileSync(rtp)] : [])];
      return mergePcaps(parts) ?? parts[0]!;
    },
  };
}

export type SpoolFiles = ReturnType<typeof spoolFiles>;
