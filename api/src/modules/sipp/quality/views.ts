import type { QualityService } from './service.js';
import { qualityCall, summarise } from './summary.js';
import type { CallQualityView, QualityCall, RunQuality, RunQualityView } from './types.js';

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

type Known = { id: string; call_id: string; started: string };

/** The run's summary and every recorded call, oldest first, for the quality charts. Errors reach the caller. */
export async function runQualityList(
  q: QualityService,
  run: RunTimes,
  calls: Known[],
): Promise<RunQuality & { calls: QualityCall[] }> {
  const found = await q.calls(
    run,
    calls.map((c) => c.call_id),
  );
  const rows = calls.flatMap((c) => {
    const quality = found.get(c.call_id);
    return quality ? [qualityCall(c, quality)] : [];
  });
  return { ...summarise([...found.values()]), calls: rows };
}
