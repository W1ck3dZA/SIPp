import type { QualityService } from './service.js';
import { summarise } from './service.js';
import type { CallQualityView, RunQualityView } from './types.js';

type RunTimes = Parameters<QualityService['calls']>[0];

/** The run's quality summary, never failing the page it sits on. */
export async function runQuality(
  q: QualityService | null,
  run: RunTimes,
  callIds: string[],
): Promise<RunQualityView> {
  if (!q) return null;
  try {
    return { status: 'ok', ...summarise([...(await q.calls(run, callIds)).values()]) };
  } catch {
    return { status: 'unavailable' };
  }
}

/** One call's quality, never failing the page it sits on. */
export async function callQuality(
  q: QualityService | null,
  run: RunTimes,
  callId: string,
): Promise<CallQualityView> {
  if (!q) return null;
  try {
    const found = await q.call(run, callId);
    return found ? { status: 'captured', ...found } : { status: 'not_captured' };
  } catch {
    return { status: 'unavailable' };
  }
}
