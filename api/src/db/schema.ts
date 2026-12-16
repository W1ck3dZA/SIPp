/** Tables, created on first start. Times are ISO 8601 UTC strings; ids are 32-character hex. */
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, priv_level TEXT NOT NULL,
  password_hash TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created TEXT NOT NULL, expires TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  mode TEXT NOT NULL, codec TEXT NOT NULL DEFAULT 'pcma', steps TEXT NOT NULL DEFAULT '[]',
  xml TEXT NOT NULL DEFAULT '', created TEXT NOT NULL, updated TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, kind TEXT NOT NULL, size INTEGER NOT NULL,
  created TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY, scenario_id TEXT NOT NULL, scenario_name TEXT NOT NULL, role TEXT NOT NULL,
  status TEXT NOT NULL, settings TEXT NOT NULL, user_id TEXT NOT NULL, user_name TEXT NOT NULL,
  slot INTEGER NOT NULL, created TEXT NOT NULL, ended TEXT, exit_code INTEGER, error TEXT
);
CREATE INDEX IF NOT EXISTS runs_created ON runs (created, id);

CREATE TABLE IF NOT EXISTS credentials (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, username TEXT NOT NULL, pvt_password TEXT NOT NULL,
  created TEXT NOT NULL, updated TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lists (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, columns TEXT NOT NULL, rows TEXT NOT NULL,
  row_count INTEGER NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL
);
`;
