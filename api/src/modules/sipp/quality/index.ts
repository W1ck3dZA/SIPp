import { createCdrSource } from './repository.js';
import { createQualityService, type QualityService } from './service.js';
import type { CdrSource } from './types.js';

export { callQuality, runQuality, runQualityList } from './views.js';
export type { QualityService } from './service.js';

/** Call quality from VoIPmonitor (or the CDRs given, in tests), or null when no database is configured. */
export function qualityFromConfig(
  c: { voipmonitorDbUrl: string; voipmonitorSpool: string },
  cdrs?: CdrSource,
): QualityService | null {
  const source = cdrs ?? (c.voipmonitorDbUrl ? createCdrSource(c.voipmonitorDbUrl) : null);
  return source ? createQualityService(source, c.voipmonitorSpool) : null;
}
