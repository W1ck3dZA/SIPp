/** Column names a run understands; any other column is still there for XML as [fieldN]. */
export const KNOWN_COLUMNS = ['number', 'caller', 'username', 'password'] as const;
export type KnownColumn = (typeof KNOWN_COLUMNS)[number];

/** A list of values for SIPp to use one row per call (an injection file). */
export type CallList = {
  id: string;
  name: string;
  columns: string[];
  row_count: number;
  created: string;
  updated: string;
};

/** The full list, for the engine. */
export type StoredList = CallList & { rows: string[][] };

/** One list with its first rows, passwords hidden. */
export type ListDetail = CallList & { preview: string[][] };

export type ListInput = { name: string; columns: string[]; rows: string[][] };
