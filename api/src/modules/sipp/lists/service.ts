import { ApiError, ValidationError, newId, toIso } from '../../../core/api.js';
import { hint } from '../credentials/service.js';
import type { ListRepository } from './repository.js';
import { parseList } from './schema.js';
import type { CallList, ListDetail, StoredList } from './types.js';

const PREVIEW_ROWS = 50;
const taken = () =>
  new ValidationError({ name: { unique: { message: 'A list with this name already exists' } } });

const summary = (l: StoredList): CallList => ({
  id: l.id,
  name: l.name,
  columns: l.columns,
  row_count: l.row_count,
  created: l.created,
  updated: l.updated,
});

/** The first rows, with any password column shown as a hint. */
function detail(l: StoredList): ListDetail {
  const secret = l.columns.indexOf('password');
  const preview = l.rows
    .slice(0, PREVIEW_ROWS)
    .map((r) => (secret < 0 ? r : r.map((c, i) => (i === secret ? hint(c) : c))));
  return { ...summary(l), preview };
}

const nameOf = (data: Record<string, unknown>) => {
  const name = typeof data.name === 'string' ? data.name.trim().slice(0, 80) : '';
  if (!name) throw new ValidationError({ name: { required: { message: 'Give the list a name' } } });
  return name;
};

/** Check and store a list, new or replacing `current`. */
function save(
  repo: ListRepository,
  data: Record<string, unknown>,
  current?: StoredList,
): ListDetail {
  const input = parseList(data);
  if (repo.nameTaken(input.name, current?.id)) throw taken();
  const now = toIso(new Date());
  const l: StoredList = {
    ...input,
    id: current?.id ?? newId(),
    created: current?.created ?? now,
    updated: now,
    row_count: input.rows.length,
  };
  repo.upsert(l);
  return detail(l);
}

/** Lists: values SIPp uses one row per call, such as numbers to dial or logins to register. */
export function createListService(repo: ListRepository) {
  const find = (id: string) => {
    const l = repo.get(id);
    if (!l) throw new ApiError(404, 'bad identifier', { list_id: id });
    return l;
  };
  return {
    list: () => repo.list(),
    get: (id: string) => detail(find(id)),
    create: (data: Record<string, unknown>) => save(repo, data),
    /** A new upload replaces every row. */
    replace: (id: string, data: Record<string, unknown>) => save(repo, data, find(id)),
    rename(id: string, data: Record<string, unknown>): ListDetail {
      const l = find(id);
      const name = nameOf(data);
      if (repo.nameTaken(name, id)) throw taken();
      const updated = toIso(new Date());
      repo.rename(id, name, updated);
      return detail({ ...l, name, updated });
    },
    remove(id: string): CallList {
      const l = find(id);
      repo.remove(id);
      return summary(l);
    },
    forRun: find,
  };
}

export type ListService = ReturnType<typeof createListService>;
