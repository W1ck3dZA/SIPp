import { all, one, run, type Db, type Row } from '../../../db/index.js';
import type { StoredCredential } from './types.js';

const toStored = (r: Row): StoredCredential => ({
  id: String(r.id),
  name: String(r.name),
  username: String(r.username),
  password: String(r.pvt_password),
  created: String(r.created),
  updated: String(r.updated),
});

/** Credentials in SQLite. The password sits in pvt_password, which no response includes. */
export function createCredentialRepository(db: Db) {
  return {
    list: () => all(db, 'SELECT * FROM credentials ORDER BY name').map(toStored),
    get(id: string) {
      const r = one(db, 'SELECT * FROM credentials WHERE id = ?', id);
      return r ? toStored(r) : undefined;
    },
    nameTaken: (name: string, exceptId = '') =>
      Boolean(one(db, 'SELECT id FROM credentials WHERE name = ? AND id != ?', name, exceptId)),
    insert(c: StoredCredential) {
      run(
        db,
        `INSERT INTO credentials (id, name, username, pvt_password, created, updated)
         VALUES (?, ?, ?, ?, ?, ?)`,
        ...[c.id, c.name, c.username, c.password, c.created, c.updated],
      );
    },
    save(c: StoredCredential) {
      run(
        db,
        'UPDATE credentials SET name = ?, username = ?, pvt_password = ?, updated = ? WHERE id = ?',
        ...[c.name, c.username, c.password, c.updated, c.id],
      );
    },
    remove: (id: string) => void run(db, 'DELETE FROM credentials WHERE id = ?', id),
  };
}

export type CredentialRepository = ReturnType<typeof createCredentialRepository>;
