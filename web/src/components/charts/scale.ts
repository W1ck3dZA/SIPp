/** Maps a value in [d0, d1] onto [r0, r1]. */
export const linear = (d0: number, d1: number, r0: number, r1: number) => (v: number) =>
  r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);

/** Round tick values from 0 up to at least `max`: 1, 2 or 5 times a power of ten apart. */
export function ticks(max: number, count = 4): number[] {
  const raw = Math.max(max, 1e-9) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw;
  const top = Math.max(step, Math.ceil(max / step) * step);
  return Array.from(
    { length: Math.round(top / step) + 1 },
    (_, i) => Math.round(i * step * 1e6) / 1e6,
  );
}

/** Seconds as m:ss, for axes and tooltips over a run or a call. */
export const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export const PAD = { top: 10, right: 12, bottom: 26, left: 40 };

/** Room on the left for the widest y label (11px text, about 6.5px a character), never less than PAD.left. */
export const padLeft = (labels: string[]) =>
  Math.max(PAD.left, Math.ceil(Math.max(0, ...labels.map((l) => l.length)) * 6.5) + 14);
