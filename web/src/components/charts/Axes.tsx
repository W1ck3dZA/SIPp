import { PAD } from './scale';

type Props = {
  width: number;
  height: number;
  y: (v: number) => number;
  yTicks: number[];
  yFormat: (v: number) => string;
  x: (v: number) => number;
  xTicks: number[];
  xFormat: (v: number) => string;
  /** Left edge of the plot; defaults to PAD.left. */
  left?: number;
};

/** Labels near either edge line up with it, so none sticks out of the card. */
const anchor = (at: number, width: number, left: number) =>
  at < left + 20 ? 'start' : at > width - PAD.right - 20 ? 'end' : 'middle';

/** Hairline gridlines with their values, the baseline one step darker, and the x labels below. */
export function Axes(props: Props) {
  const { width, height, y, yTicks, yFormat, x, xTicks, xFormat, left = PAD.left } = props;
  return (
    <g aria-hidden="true">
      {yTicks.map((t, i) => (
        <g key={t}>
          <line
            className={i === 0 ? 'ch-axis' : 'ch-grid'}
            x1={left}
            x2={width - PAD.right}
            y1={y(t)}
            y2={y(t)}
          />
          <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end">
            {yFormat(t)}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <text key={t} x={x(t)} y={height - 8} textAnchor={anchor(x(t), width, left)}>
          {xFormat(t)}
        </text>
      ))}
    </g>
  );
}

/** Left and right arrows step an index through 0..n-1; Escape clears it. Returns true when it handled the key. */
export function stepKey(
  key: string,
  n: number,
  set: (f: (a: number | null) => number | null) => void,
) {
  if (key === 'Escape') return (set(() => null), true);
  const step = ({ ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[key];
  if (!step || n === 0) return false;
  set((a) => Math.min(n - 1, Math.max(0, (a ?? -step) + step)));
  return true;
}
