import { all, one, run, type Db, type Row } from '../../../db/index.js';
import type { Run, RunStatus } from './types.js';

const toRun = (r: Row): Run => ({
  id: String(r.id),
  scenario_id: String(r.scenario_id),
  scenario_name: String(r.scenario_name),
  role: String(r.role) as Run['role'],
  status: String(r.status) as RunStatus,
  settings: JSON.parse(String(r.settings)),
  user_id: String(r.user_id),
  user_name: String(r.user_name),
  slot: Number(r.slot),
  created: String(r.created),
  ended: r.ended === null ? null : String(r.ended),
  exit_code: r.exit_code === null ? null : Number(r.exit_code),
  error: r.error === null ? null : String(r.error),
});

const INSERT_COLUMNS =
  'id, scenario_id, scenario_name, role, status, settings, user_id, user_name, slot, created';
type Ending = { status: RunStatus; ended: string; exit_code: number | null; error: string | null };

/** Runs in SQLite, newest first by default, paged by (created, id). */
export function createRunRepository(db: Db) {
  return {
    list(o: { limit: number; after?: [string, string]; ascending: boolean; status?: string }) {
      const op = o.ascending ? '>' : '<';
      const where = [
        o.after ? `(created, id) ${op} (?, ?)` : '',
        o.status ? 'status = ?' : '',
      ].filter(Boolean);
      const args = [...(o.after ?? []), ...(o.status ? [o.status] : [])];
      const sql = `SELECT * FROM runs ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
        ORDER BY created ${o.ascending ? 'ASC' : 'DESC'}, id ${o.ascending ? 'ASC' : 'DESC'} LIMIT ?`;
      return all(db, sql, ...args, o.limit).map(toRun);
    },
    get(id: string) {
      const r = one(db, 'SELECT * FROM runs WHERE id = ?', id);
      return r ? toRun(r) : undefined;
    },
    live: () => all(db, "SELECT * FROM runs WHERE status IN ('running', 'stopping')").map(toRun),
    insert(r: Run) {
      const sql = `INSERT INTO runs (${INSERT_COLUMNS}) VALUES (${INSERT_COLUMNS.split(',').map(() => '?')})`;
      const { id, scenario_id, scenario_name, role, status, user_id, user_name, slot, created } = r;
      const values = [id, scenario_id, scenario_name, role, status, JSON.stringify(r.settings)];
      run(db, sql, ...values, ...[user_id, user_name, slot, created]);
    },
    setStatus(id: string, status: RunStatus) {
      run(db, 'UPDATE runs SET status = ? WHERE id = ?', status, id);
    },
    finish(id: string, r: Ending) {
      const sql = 'UPDATE runs SET status = ?, ended = ?, exit_code = ?, error = ? WHERE id = ?';
      run(db, sql, ...[r.status, r.ended, r.exit_code, r.error, id]);
    },
  };
}

export type RunRepository = ReturnType<typeof createRunRepository>;
