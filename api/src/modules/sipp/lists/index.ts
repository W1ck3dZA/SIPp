import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { assertId, requireAccount, success, successPage } from '../../../core/api.js';
import { bodyData } from '../../../lib/body.js';
import type { Auth } from '../../types.js';
import type { ListService } from './service.js';

type Req = FastifyRequest<{ Params: { accountId: string; id: string } }>;

/** /sipp/lists: CSV lists for runs. Create and replace take the file as text in data.csv. */
export default async function lists(
  app: FastifyInstance,
  opts: { auth: Auth; base: string; service: ListService },
): Promise<void> {
  const { service, base } = opts;
  const pre = { preHandler: requireAccount(opts.auth), bodyLimit: 8 * 1024 * 1024 };
  const id = (req: Req) => {
    assertId(req.params.id, 'list_id');
    return req.params.id;
  };
  app.get(base, pre, async (req: Req, reply: FastifyReply) =>
    successPage(req, reply, service.list()),
  );
  app.put(base, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.create(bodyData(req)), {}, 201),
  );
  app.get(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.get(id(req))),
  );
  app.post(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.replace(id(req), bodyData(req))),
  );
  app.patch(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.rename(id(req), bodyData(req))),
  );
  app.delete(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.remove(id(req))),
  );
}
