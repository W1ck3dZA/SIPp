import { all, one, run, type Db, type Row } from '../../../db/index.js';

export type Media = {
  id: string;
  name: string;
  kind: 'wav' | 'pcap';
  size: number;
  created: string;
};

const toMedia = (r: Row): Media => ({
  id: String(r.id),
  name: String(r.name),
  kind: String(r.kind) as Media['kind'],
  size: Number(r.size),
  created: String(r.created),
});

/** Media rows in SQLite; the files themselves are handled by files.ts. */
export function createMediaRepository(db: Db) {
  return {
    list: () => all(db, 'SELECT * FROM media ORDER BY name').map(toMedia),
    get(id: string) {
      const r = one(db, 'SELECT * FROM media WHERE id = ?', id);
      return r ? toMedia(r) : undefined;
    },
    byName(name: string) {
      const r = one(db, 'SELECT * FROM media WHERE name = ?', name);
      return r ? toMedia(r) : undefined;
    },
    insert(m: Media) {
      run(
        db,
        'INSERT INTO media (id, name, kind, size, created) VALUES (?, ?, ?, ?, ?)',
        m.id,
        m.name,
        m.kind,
        m.size,
        m.created,
      );
    },
    remove(id: string) {
      run(db, 'DELETE FROM media WHERE id = ?', id);
    },
    /** Names of scenarios that play this file, so it isn't deleted from under them. */
    usedBy(name: string): string[] {
      const like = `%${name}%`;
      return all(db, 'SELECT name FROM scenarios WHERE steps LIKE ? OR xml LIKE ?', like, like).map(
        (r) => String(r.name),
      );
    },
  };
}

export type MediaRepository = ReturnType<typeof createMediaRepository>;
