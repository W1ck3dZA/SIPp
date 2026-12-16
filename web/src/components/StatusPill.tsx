import { RUN_STATUS } from '../lib/status';
import type { RunStatus } from '../lib/types';

export function StatusPill({ status }: { status: RunStatus }) {
  const s = RUN_STATUS[status];
  return <span className={`st-pill ${s.st}`}>{s.label}</span>;
}
