import type { FastifyInstance } from 'fastify';
import { requireAccount, requireAdmin } from '../../../core/api.js';
import type { Auth } from '../../types.js';
import { createRunHandlers } from './handlers.js';
import type { RunService } from './service/index.js';

/**
 * /sipp/runs: list and start runs; /runs/{id}/stops stops one; /runs/stops stops every live run (admins). Calls and
 * their SIP messages come from SIPp's message log; /logs holds its output, errors and the scenario it ran. With
 * VoIPmonitor, a call's /audio (stereo WAV) and /pcap (its SIP and RTP) are downloads.
 */
export default async function runs(
  app: FastifyInstance,
  opts: { auth: Auth; base: string; service: RunService },
): Promise<void> {
  const h = createRunHandlers(opts.service);
  const signedIn = requireAccount(opts.auth);
  const pre = { preHandler: signedIn };
  const b = opts.base;
  app.get(b, pre, h.list);
  app.put(b, pre, h.start);
  app.put(`${b}/stops`, { preHandler: [signedIn, requireAdmin] }, h.stopAll);
  app.get(`${b}/:id`, pre, h.get);
  app.put(`${b}/:id/stops`, pre, h.stop);
  app.get(`${b}/:id/logs`, pre, h.logs);
  app.get(`${b}/:id/calls`, pre, h.calls);
  app.get(`${b}/:id/calls/:callId`, pre, h.call);
  app.get(`${b}/:id/quality`, pre, h.quality);
  app.get(`${b}/:id/calls/:callId/timeline`, pre, h.timeline);
  app.get(`${b}/:id/calls/:callId/audio`, pre, h.audio);
  app.get(`${b}/:id/calls/:callId/pcap`, pre, h.pcap);
}
