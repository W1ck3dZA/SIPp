import { all, getMeta, one, run, setMeta, type Db, type Row } from '../../../db/index.js';
import type { Scenario } from './types.js';

const toScenario = (r: Row): Scenario => ({
  id: String(r.id),
  name: String(r.name),
  role: String(r.role) as Scenario['role'],
  description: String(r.description),
  mode: String(r.mode) as Scenario['mode'],
  codec: String(r.codec) as Scenario['codec'],
  steps: JSON.parse(String(r.steps)),
  xml: String(r.xml),
  created: String(r.created),
  updated: String(r.updated),
});

const SEEDED = 'seeded_templates';

/** Which built-in templates were already added once, kept in the meta table. */
const seedRecord = (db: Db) => ({
  /** undefined on an install from before the record was kept. */
  seededTemplates(): string[] | undefined {
    const v = getMeta(db, SEEDED);
    return v === undefined ? undefined : (JSON.parse(v) as string[]);
  },
  markSeeded: (names: string[]) => setMeta(db, SEEDED, JSON.stringify(names)),
});

/** Scenarios in SQLite. Steps are stored as JSON; xml holds only hand-written XML. */
export function createScenarioRepository(db: Db) {
  const write = (sql: string, s: Scenario) =>
    run(
      db,
      sql,
      s.name,
      s.role,
      s.description,
      s.mode,
      s.codec,
      JSON.stringify(s.steps),
      s.mode === 'xml' ? s.xml : '',
      s.updated,
      s.id,
      s.created,
    );

  return {
    list: () => all(db, 'SELECT * FROM scenarios ORDER BY role, name, id').map(toScenario),
    get(id: string) {
      const r = one(db, 'SELECT * FROM scenarios WHERE id = ?', id);
      return r ? toScenario(r) : undefined;
    },
    count: () => Number(one(db, 'SELECT COUNT(*) AS n FROM scenarios')?.n ?? 0),
    insert: (s: Scenario) =>
      write(
        'INSERT INTO scenarios (name, role, description, mode, codec, steps, xml, updated, id, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        s,
      ),
    save: (s: Scenario) =>
      write(
        'UPDATE scenarios SET name = ?, role = ?, description = ?, mode = ?, codec = ?, steps = ?, xml = ?, updated = ? WHERE id = ? AND created = ?',
        s,
      ),
    remove: (id: string) => run(db, 'DELETE FROM scenarios WHERE id = ?', id),
    ...seedRecord(db),
  };
}

export type ScenarioRepository = ReturnType<typeof createScenarioRepository>;
