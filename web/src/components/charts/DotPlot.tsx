import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Axes, stepKey } from './Axes';
import { linear, PAD, ticks } from './scale';
import { Tip, type TipRow } from './Tip';
import { useWidth } from './useWidth';

export type Dot = { id: string; x: number; y: number; title: string; rows: TipRow[] };
type Props = {
  label: string;
  dots: Dot[];
  y: { min: number; max: number; ticks: number[]; line?: { at: number; label: string } };
  xLabel: (x: number) => string;
  onPick: (id: string) => void;
  height?: number;
};

/** The index of the point nearest (px, py), within 40px, or null. */
function closest(points: [number, number][], px: number, py: number): number | null {
  let best: number | null = null;
  let dist = 40 ** 2;
  points.forEach(([cx, cy], i) => {
    const d = (cx - px) ** 2 + (cy - py) ** 2;
    if (d < dist) [best, dist] = [i, d];
  });
  return best;
}

/**
 * One dot per item over time. The pointer picks the nearest dot (no tiny targets); arrow keys step through them
 * in time order, and Enter or a click opens the one shown.
 */
export function DotPlot({ label, dots, y: ys, xLabel, onPick, height = 220 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const maxX = Math.max(1, ...dots.map((d) => d.x));
  const x = linear(0, maxX, PAD.left + 6, width - PAD.right - 6);
  const y = linear(ys.min, ys.max, height - PAD.bottom, PAD.top);
  const xTicks = ticks(maxX, Math.max(2, Math.floor(width / 120))).filter((t) => t <= maxX);
  const nearest = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(
      closest(
        dots.map((d) => [x(d.x), y(d.y)]),
        e.clientX - box.left,
        e.clientY - box.top,
      ),
    );
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && at !== null) return onPick(dots[at]!.id);
    if (stepKey(e.key, dots.length, setAt)) e.preventDefault();
  };
  const shown = at === null ? null : dots[at];
  return (
    <div className="ch" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        tabIndex={0}
        className={shown ? 'ch-pick' : undefined}
        onPointerMove={nearest}
        onPointerLeave={() => setAt(null)}
        onKeyDown={key}
        onBlur={() => setAt(null)}
        onClick={() => shown && onPick(shown.id)}
      >
        <Axes
          width={width}
          height={height}
          y={y}
          yTicks={ys.ticks}
          yFormat={String}
          x={x}
          xTicks={xTicks}
          xFormat={xLabel}
        />
        {ys.line && (
          <g>
            <line
              className="ch-ref"
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(ys.line.at)}
              y2={y(ys.line.at)}
            />
            <text x={width - PAD.right} y={y(ys.line.at) - 6} textAnchor="end">
              {ys.line.label}
            </text>
          </g>
        )}
        {dots.map((d, i) => (
          <circle
            key={d.id}
            className={`ch-dot${i === at ? ' on' : ''}`}
            cx={x(d.x)}
            cy={y(d.y)}
            r={i === at ? 6 : 4}
          />
        ))}
      </svg>
      {shown && (
        <Tip x={x(shown.x)} y={y(shown.y)} width={width} title={shown.title} rows={shown.rows} />
      )}
    </div>
  );
}
