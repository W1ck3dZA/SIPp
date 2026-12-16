import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Axes, stepKey } from './Axes';
import { linear, PAD, padLeft, ticks } from './scale';
import { Tip } from './Tip';
import { useWidth } from './useWidth';

export type Series = { name: string; color: string; values: (number | null)[] };
type Props = {
  label: string;
  series: Series[];
  format: (v: number) => string;
  xLabel: (i: number) => string;
  height?: number;
};

/** A path through the values, broken where a value is missing. */
function path(values: (number | null)[], x: (i: number) => number, y: (v: number) => number) {
  let d = '';
  let open = false;
  values.forEach((v, i) => {
    if (v === null) return void (open = false);
    d += `${open ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    open = true;
  });
  return d;
}

/** Lines over seconds, with a crosshair that snaps to the nearest one and a readout of every series there. */
export function LineChart({ label, series, format, xLabel, height = 180 }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [at, setAt] = useState<number | null>(null);
  const n = Math.max(1, ...series.map((s) => s.values.length));
  const max = Math.max(
    0,
    ...series.flatMap((s) => s.values.filter((v): v is number => v !== null)),
  );
  const yTicks = ticks(max || 1);
  const left = padLeft(yTicks.map(format));
  const x = linear(0, Math.max(n - 1, 1), left, width - PAD.right);
  const y = linear(0, yTicks.at(-1)!, height - PAD.bottom, PAD.top);
  const xTicks = ticks(n - 1, Math.max(2, Math.floor(width / 120))).filter((t) => t <= n - 1);
  const snap = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - box.left - left) / (width - left - PAD.right)) * (n - 1));
    setAt(Math.min(n - 1, Math.max(0, i)));
  };
  const key = (e: KeyboardEvent) => stepKey(e.key, n, setAt) && e.preventDefault();
  return (
    <div className="ch" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        tabIndex={0}
        onPointerMove={snap}
        onPointerLeave={() => setAt(null)}
        onKeyDown={key}
        onBlur={() => setAt(null)}
      >
        <Axes
          width={width}
          height={height}
          y={y}
          yTicks={yTicks}
          yFormat={format}
          x={x}
          xTicks={xTicks}
          xFormat={xLabel}
          left={left}
        />
        {at !== null && (
          <line className="ch-cross" x1={x(at)} x2={x(at)} y1={PAD.top} y2={height - PAD.bottom} />
        )}
        <Marks series={series} at={at} x={x} y={y} />
      </svg>
      {at !== null && (
        <Tip
          x={x(at)}
          y={PAD.top}
          width={width}
          title={xLabel(at)}
          rows={series.map((s) => ({
            key: s.color,
            label: s.name,
            value: s.values[at] == null ? 'None' : format(s.values[at]!),
          }))}
        />
      )}
    </div>
  );
}

type MarksProps = {
  series: Series[];
  at: number | null;
  x: (i: number) => number;
  y: (v: number) => number;
};

/** The 2px lines, and a ringed dot on each where the crosshair sits. */
function Marks({ series, at, x, y }: MarksProps) {
  return (
    <>
      {series.map((s) => (
        <path
          key={s.name}
          className="ch-line"
          d={path(s.values, x, y)}
          style={{ stroke: s.color }}
        />
      ))}
      {at !== null &&
        series.map((s) => {
          const v = s.values[at];
          return v == null ? null : (
            <circle
              key={s.name}
              className="ch-dot"
              cx={x(at)}
              cy={y(v)}
              r={4}
              style={{ fill: s.color }}
            />
          );
        })}
    </>
  );
}
