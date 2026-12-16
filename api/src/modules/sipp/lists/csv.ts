/** A small reader for CSV text: quoted cells, "" inside quotes, and CRLF line endings. */
class Reader {
  rows: string[][] = [];
  private row: string[] = [];
  private cell = '';
  private quoted = false;

  constructor(private readonly delimiter: string) {}

  /** Read one character; returns how many extra characters it used (1 for an escaped quote). */
  read(ch: string, next: string | undefined): number {
    if (this.quoted) return this.inQuotes(ch, next);
    if (ch === '"' && this.cell.trim() === '') this.quoted = true;
    else if (ch === this.delimiter) this.endCell();
    else if (ch === '\n') this.endRow();
    else if (ch !== '\r') this.cell += ch;
    return 0;
  }

  private inQuotes(ch: string, next: string | undefined): number {
    if (ch !== '"') this.cell += ch;
    else if (next === '"') return ((this.cell += '"'), 1);
    else this.quoted = false;
    return 0;
  }

  endCell() {
    this.row.push(this.cell.trim());
    this.cell = '';
  }

  endRow() {
    this.endCell();
    this.rows.push(this.row);
    this.row = [];
  }

  finish(): string[][] {
    if (this.cell || this.row.length) this.endRow();
    return this.rows.filter((r) => r.some((c) => c !== ''));
  }
}

/** Split CSV text into rows of cells. */
export function parseCsv(text: string, delimiter: string): string[][] {
  const reader = new Reader(delimiter);
  for (let i = 0; i < text.length; i += 1) i += reader.read(text[i]!, text[i + 1]);
  return reader.finish();
}

/** Tabs when the first line has them; semicolons when it has them and no commas (SIPp's own format); else commas. */
export const delimiterOf = (text: string) => {
  const first = text.split('\n', 1)[0] ?? '';
  if (first.includes('\t')) return '\t';
  return first.includes(';') && !first.includes(',') ? ';' : ',';
};
