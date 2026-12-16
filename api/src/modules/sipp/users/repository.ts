import { all, one, run, type Db, type Row } from '../../../db/index.js';
import type { User } from './types.js';

const COLUMNS = 'id, email, name, priv_level, created, updated';
const toUser = (r: Row): User => ({
  id: String(r.id),
  email: String(r.email),
  name: String(r.name),
  priv_level: String(r.priv_level) as User['priv_level'],
  created: String(r.created),
  updated: String(r.updated),
});

/** Users in SQLite. Password hashes stay in here and never reach the service's callers. */
export function createUserRepository(db: Db) {
  return {
    list: () => all(db, `SELECT ${COLUMNS} FROM users ORDER BY name, id`).map(toUser),
    get(id: string) {
      const r = one(db, `SELECT ${COLUMNS} FROM users WHERE id = ?`, id);
      return r ? toUser(r) : undefined;
    },
    byEmail(email: string) {
      const r = one(db, `SELECT ${COLUMNS} FROM users WHERE email = ?`, email);
      return r ? toUser(r) : undefined;
    },
    passwordHash: (id: string) =>
      String(one(db, 'SELECT password_hash FROM users WHERE id = ?', id)?.password_hash ?? ''),
    countAdmins: () =>
      Number(one(db, "SELECT COUNT(*) AS n FROM users WHERE priv_level = 'admin'")?.n ?? 0),
    insert(u: User, passwordHash: string) {
      const sql = `INSERT INTO users (${COLUMNS}, password_hash) VALUES (?, ?, ?, ?, ?, ?, ?)`;
      run(db, sql, ...[u.id, u.email, u.name, u.priv_level, u.created, u.updated], passwordHash);
    },
    save(u: User) {
      const sql = 'UPDATE users SET email = ?, name = ?, priv_level = ?, updated = ? WHERE id = ?';
      run(db, sql, ...[u.email, u.name, u.priv_level, u.updated, u.id]);
    },
    setPassword(id: string, passwordHash: string) {
      run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, id);
      run(db, 'DELETE FROM sessions WHERE user_id = ?', id);
    },
    remove(id: string) {
      run(db, 'DELETE FROM sessions WHERE user_id = ?', id);
      run(db, 'DELETE FROM users WHERE id = ?', id);
    },
  };
}

export type UserRepository = ReturnType<typeof createUserRepository>;
