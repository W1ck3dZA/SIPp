export type TipRow = { key?: string; value: string; label: string };

/** The floating readout: the value leads, the series follows, keyed by a short stroke of its colour. */
export function Tip({
  x,
  y,
  width,
  title,
  rows,
}: {
  x: number;
  y: number;
  width: number;
  title: string;
  rows: TipRow[];
}) {
  const left = Math.min(Math.max(x + 12, 0), Math.max(width - 180, 0));
  return (
    <div className="ch-tip" style={{ left, top: Math.max(y - 12, 0) }} role="status">
      <p className="ch-tip-t">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="ch-tip-r">
          {r.key && <i className="ch-key" style={{ background: r.key }} aria-hidden="true" />}
          <strong>{r.value}</strong> <span>{r.label}</span>
        </p>
      ))}
    </div>
  );
}
