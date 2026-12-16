import { validator } from '../../../core/api.js';
import { delimiterOf, parseCsv } from './csv.js';
import type { ListInput } from './types.js';

export const MAX_ROWS = 50_000;
const MAX_COLUMNS = 10;
const COLUMN = /^[a-z][a-z0-9_]{0,31}$/;
/** SIPp splits on ; and reads [ ] as keywords, so a value may not hold them or line breaks. */
const CELL = /^[^;[\]\r\n]{0,128}$/;

type V = ReturnType<typeof validator>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/**
 * The first line names the columns. A file of numbers alone, with no names, is one column called number.
 */
function split(text: string): { columns: string[]; rows: string[][] } {
  const all = parseCsv(text, delimiterOf(text));
  const head = all[0] ?? [];
  if (head.length === 1 && /^[+0-9*#]+$/.test(head[0] ?? ''))
    return { columns: ['number'], rows: all };
  return { columns: head.map((c) => c.toLowerCase().replace(/[\s-]+/g, '_')), rows: all.slice(1) };
}

function checkColumns(v: V, columns: string[]) {
  if (!columns.length || columns.length > MAX_COLUMNS)
    return v.add('csv', 'maxItems', `Name 1 to ${MAX_COLUMNS} columns on the first line`);
  const bad = columns.find((c) => !COLUMN.test(c));
  if (bad !== undefined)
    v.add('csv', 'pattern', `Column "${bad}": start with a letter; use letters, digits or _`);
  if (new Set(columns).size !== columns.length)
    v.add('csv', 'unique', 'Each column needs its own name');
}

function checkRows(v: V, columns: string[], rows: string[][]) {
  if (!rows.length) return v.add('csv', 'minItems', 'Add at least one row under the column names');
  if (rows.length > MAX_ROWS) return v.add('csv', 'maxItems', `Use at most ${MAX_ROWS} rows`);
  const at = rows.findIndex((r) => r.length !== columns.length || !r.every((c) => CELL.test(c)));
  if (at >= 0) {
    const line = at + 2;
    v.add(
      'csv',
      'format',
      rows[at]!.length !== columns.length
        ? `Line ${line} has ${rows[at]!.length} values; the first line names ${columns.length}`
        : `Line ${line}: values can be up to 128 characters, without ; [ or ]`,
    );
  }
}

/** Check a list sent as CSV text in data.csv. */
export function parseList(data: Record<string, unknown>): ListInput {
  const v = validator();
  const name = str(data.name).trim().slice(0, 80);
  if (!name) v.add('name', 'required', 'Give the list a name');
  const { columns, rows } = split(str(data.csv));
  checkColumns(v, columns);
  if (columns.length) checkRows(v, columns, rows);
  v.throw();
  return { name, columns, rows };
}
