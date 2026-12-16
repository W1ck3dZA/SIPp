import { ChartLine, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

type Props = {
  title: string;
  sub?: ReactNode;
  table: ReactNode;
  children: ReactNode;
  wide?: boolean;
};

/** A chart in a card, with a button that swaps it for the same numbers as a table. */
export function ChartCard({ title, sub, table, children, wide }: Props) {
  const [asTable, setAsTable] = useState(false);
  const label = asTable
    ? `Show ${title.toLowerCase()} as a chart`
    : `Show ${title.toLowerCase()} as a table`;
  return (
    <section className={`dp-card ch-card${wide ? ' ch-wide' : ''}`}>
      <div className="ch-hd">
        <div className="sp-grow">
          <h3 className="dp-h">{title}</h3>
          {sub && <p className="s sp-tight">{sub}</p>}
        </div>
        <button
          className="pb pb-sm ch-swap"
          type="button"
          aria-pressed={asTable}
          aria-label={label}
          title={label}
          onClick={() => setAsTable(!asTable)}
        >
          {asTable ? (
            <ChartLine size={16} aria-hidden="true" />
          ) : (
            <Table2 size={16} aria-hidden="true" />
          )}
        </button>
      </div>
      {asTable ? <div className="ch-table">{table}</div> : children}
    </section>
  );
}
