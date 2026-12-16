// Times arrive as UTC; people see them in their own time zone. en-GB gives "2 Dec" rather than "02 Dec".
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const clock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const clockS = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

/** "Today 14:05", "Yesterday 09:12" or "2 Dec 14:05". */
export function when(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const diff = Math.round((startOf(today) - startOf(d)) / 86_400_000);
  const label = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : day.format(d);
  return `${label} ${clock.format(d)}`;
}
const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const timeOfDay = (iso: string) => clockS.format(new Date(iso));

/** 75 -> "1 min 15 s", 3600 -> "1 h 0 min". */
export function duration(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min ${s % 60} s`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
}

export const ms = (n: number) =>
  n >= 10_000 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`;

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
