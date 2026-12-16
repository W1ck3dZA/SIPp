import type { FastifyReply, FastifyRequest } from 'fastify';
import { createReadStream, statSync } from 'node:fs';
import { assertId, pageParams, success, successPage } from '../../../core/api.js';
import { bodyData } from '../../../lib/body.js';
import type { RunService } from './service/index.js';

type Req = FastifyRequest<{
  Params: { accountId: string; id: string; callId: string };
  Querystring: Record<string, string>;
}>;
type Reply = FastifyReply;

const runId = (req: Req) => {
  assertId(req.params.id, 'run_id');
  return req.params.id;
};

/** Runs newest first, paged by (created, id). */
function list(service: RunService, req: Req, reply: Reply) {
  const p = pageParams(req.query);
  const { pageSize: size, startKey, ascending } = p;
  const rows = service.list({
    limit: size + 1,
    after: startKey,
    ascending,
    status: req.query.filter_status,
  });
  const page = rows.slice(0, size);
  const last = page.at(-1);
  const nextKey = rows.length > size && last ? [last.created, last.id] : undefined;
  return successPage(req, reply, page, { rawStartKey: p.rawStartKey, nextKey });
}

/** Calls in the order SIPp first logged them; the key is the position to start from. */
function calls(service: RunService, req: Req, reply: Reply) {
  const p = pageParams(req.query);
  const from = typeof p.startKey === 'number' ? p.startKey : 0;
  const { rows, more } = service.calls(runId(req), from, p.pageSize);
  const nextKey = more ? from + p.pageSize : undefined;
  return successPage(req, reply, rows, { rawStartKey: p.rawStartKey, nextKey });
}

/** A call's recording or pcap as a file download, outside the envelope. */
async function capture(service: RunService, req: Req, reply: Reply, kind: 'audio' | 'pcap') {
  assertId(req.params.callId, 'call_id');
  const found = await service.capture(runId(req), req.params.callId, kind);
  const name = `call-${req.params.callId}.${kind === 'audio' ? 'wav' : 'pcap'}`;
  reply
    .header('cache-control', 'private, max-age=60')
    .header('content-disposition', `attachment; filename="${name}"`);
  if (typeof found === 'string') {
    reply.header('content-length', statSync(found).size);
    return reply.type('audio/wav').send(createReadStream(found));
  }
  return reply.type('application/vnd.tcpdump.pcap').send(found);
}

/** Thin: read the request, call the service, shape the envelope. */
export function createRunHandlers(service: RunService) {
  return {
    list: async (req: Req, reply: Reply) => list(service, req, reply),
    start: async (req: Req, reply: Reply) =>
      success(req, reply, service.start(req.auth!.user_id, bodyData(req)), {}, 201),
    stopAll: async (req: Req, reply: Reply) => success(req, reply, service.stopAll(), {}, 202),
    get: async (req: Req, reply: Reply) => success(req, reply, await service.get(runId(req))),
    stop: async (req: Req, reply: Reply) => success(req, reply, service.stop(runId(req)), {}, 202),
    logs: async (req: Req, reply: Reply) => success(req, reply, service.logs(runId(req))),
    calls: async (req: Req, reply: Reply) => calls(service, req, reply),
    async call(req: Req, reply: Reply) {
      assertId(req.params.callId, 'call_id');
      return success(req, reply, await service.call(runId(req), req.params.callId));
    },
    quality: async (req: Req, reply: Reply) =>
      success(req, reply, await service.quality(runId(req))),
    async timeline(req: Req, reply: Reply) {
      assertId(req.params.callId, 'call_id');
      return success(req, reply, await service.timeline(runId(req), req.params.callId));
    },
    audio: async (req: Req, reply: Reply) => capture(service, req, reply, 'audio'),
    pcap: async (req: Req, reply: Reply) => capture(service, req, reply, 'pcap'),
  };
}
