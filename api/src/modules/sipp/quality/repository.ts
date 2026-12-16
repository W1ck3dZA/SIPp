import { createPool, type RowDataPacket } from 'mysql2/promise';
import type { CdrRow, CdrSource, Stream } from './types.js';

const COLUMNS = `n.fbasename AS call_id, c.calldate AS captured_local, c.connect_duration,
  c.lastSIPresponseNum AS last_code, DATE_FORMAT(c.calldate, '%Y-%m-%d/%H/%i') AS dir,
  c.a_mos_min_mult10, c.b_mos_min_mult10, c.a_received, c.b_received, c.a_lost, c.b_lost,
  c.a_avgjitter_mult10, c.b_avgjitter_mult10, c.a_maxjitter, c.b_maxjitter, c.a_payload, c.b_payload`;

const CHUNK = 500;
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const tenth = (v: unknown) => (num(v) === null ? null : num(v)! / 10);

/** VoIPmonitor's a side is the caller's stream, b the callee's. */
function stream(r: RowDataPacket, side: 'a' | 'b'): Stream {
  const packets = num(r[`${side}_received`]) ?? 0;
  return {
    mos: packets > 0 ? tenth(r[`${side}_mos_min_mult10`]) : null,
    packets,
    lost: num(r[`${side}_lost`]) ?? 0,
    jitter_avg_ms: tenth(r[`${side}_avgjitter_mult10`]),
    jitter_max_ms: num(r[`${side}_maxjitter`]),
    codec: num(r[`${side}_payload`]),
  };
}

const toRow = (r: RowDataPacket): CdrRow => ({
  call_id: String(r.call_id),
  captured_local: String(r.captured_local),
  connected_s: num(r.connect_duration),
  last_code: num(r.last_code),
  dir: String(r.dir),
  caller_to_callee: stream(r, 'a'),
  callee_to_caller: stream(r, 'b'),
});

/** "2026-12-16 12:00:00": the window is a day wide either side, so the sniffer's zone does not matter. */
const sqlTime = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ');

/** Reads CDRs from VoIPmonitor's MariaDB with a read-only login. Times come back as text: they carry no zone. */
export function createCdrSource(url: string): CdrSource {
  const pool = createPool({
    uri: url,
    connectionLimit: 4,
    dateStrings: true,
    connectTimeout: 5000,
  });
  return {
    async find(callIds, from, to) {
      const out: CdrRow[] = [];
      for (let i = 0; i < callIds.length; i += CHUNK) {
        const [rows] = await pool.query<RowDataPacket[]>(
          `SELECT ${COLUMNS} FROM cdr c JOIN cdr_next n ON n.cdr_ID = c.ID
           WHERE n.fbasename IN (?) AND c.calldate BETWEEN ? AND ? ORDER BY c.calldate`,
          [callIds.slice(i, i + CHUNK), sqlTime(from), sqlTime(to)],
        );
        out.push(...rows.map(toRow));
      }
      return out;
    },
    close: () => pool.end(),
  };
}
