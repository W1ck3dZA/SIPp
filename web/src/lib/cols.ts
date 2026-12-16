import type { CSSProperties } from 'react';

/** Ledger column widths (--cols, --cols-md, --cols-sm in admin.css) as a style React accepts. */
export const cols = (c: { all: string; md?: string; sm?: string }): CSSProperties =>
  ({
    '--cols': c.all,
    ...(c.md && { '--cols-md': c.md }),
    ...(c.sm && { '--cols-sm': c.sm }),
  }) as CSSProperties;
