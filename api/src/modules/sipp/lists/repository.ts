import { all, one, run, type Db, type Row } from '../../../db/index.js';
import type { CallList, StoredList } from './types.js';

const toList = (r: Row): CallList => ({
  id: String(r.id),
  name: String(r.name),
  columns: JSON.parse(String(r.columns)),
  row_count: Number(r.row_count),
  created: String(r.created),
  updated: String(r.updated),
});

const SUMMARY = 'id, name, columns, row_count, created, updated';

/** Lists in SQLite. The rows are one JSON value, read only when a list is opened or used. */
export function createListRepository(db: Db) {
  return {
    list: () => all(db, `SELECT ${SUMMARY} FROM lists ORDER BY name`).map(toList),
    get(id: string): StoredList | undefined {
      const r = one(db, 'SELECT * FROM lists WHERE id = ?', id);
      return r ? { ...toList(r), rows: JSON.parse(String(r.rows)) } : undefined;
    },
    nameTaken: (name: string, exceptId = '') =>
      Boolean(one(db, 'SELECT id FROM lists WHERE name = ? AND id != ?', name, exceptId)),
    upsert(l: StoredList) {
      run(
        db,
        `INSERT INTO lists (id, name, columns, rows, row_count, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, columns = excluded.columns,
           rows = excluded.rows, row_count = excluded.row_count, updated = excluded.updated`,
        ...[l.id, l.name, JSON.stringify(l.columns), JSON.stringify(l.rows)],
        ...[l.rows.length, l.created, l.updated],
      );
    },
    rename: (id: string, name: string, updated: string) =>
      void run(db, 'UPDATE lists SET name = ?, updated = ? WHERE id = ?', name, updated, id),
    remove: (id: string) => void run(db, 'DELETE FROM lists WHERE id = ?', id),
  };
}

export type ListRepository = ReturnType<typeof createListRepository>;
