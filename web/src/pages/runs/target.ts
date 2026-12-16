import type { Run } from '../../lib/types';

/** Where a run points: "10.0.0.1:5060 · 27820000001" for a call, "Port 5110" for an answering run. */
export function target(r: Pick<Run, 'settings'>): string {
  const s = r.settings;
  if ('target_host' in s) return `${s.target_host}:${s.target_port} · ${s.list_name ?? s.number}`;
  return `Port ${s.listen_port} ${s.transport.toUpperCase()}`;
}
