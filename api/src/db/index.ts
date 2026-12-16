import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { newId } from '../core/api.js';
import { SCHEMA } from './schema.js';

export type Db = DatabaseSync;
export type Row = Record<string, string | number | null>;

/** Open (or create) the database in dataDir and make sure every table exists. */
export function openDb(dataDir: string): Db {
  if (dataDir === ':memory:') return prepare(new DatabaseSync(':memory:'));
  mkdirSync(dataDir, { recursive: true });
  return prepare(new DatabaseSync(join(dataDir, 'sipp.db')));
}

function prepare(db: Db): Db {
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}

/** The one team account every route belongs to, created on first start. */
export function accountId(db: Db): string {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'account_id'").get() as
    Row | undefined;
  if (row) return String(row.value);
  const id = newId();
  db.prepare("INSERT INTO meta (key, value) VALUES ('account_id', ?)").run(id);
  return id;
}

/** A value kept in the meta table, or undefined when it was never set. */
export function getMeta(db: Db, key: string): string | undefined {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as Row | undefined;
  return row ? String(row.value) : undefined;
}

export function setMeta(db: Db, key: string, value: string): void {
  db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export const all = (db: Db, sql: string, ...args: (string | number | null)[]) =>
  db.prepare(sql).all(...args) as Row[];

export const one = (db: Db, sql: string, ...args: (string | number | null)[]) =>
  db.prepare(sql).get(...args) as Row | undefined;

export const run = (db: Db, sql: string, ...args: (string | number | null)[]) => {
  db.prepare(sql).run(...args);
};
