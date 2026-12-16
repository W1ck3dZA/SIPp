import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { assertId, requireAccount, success, successPage } from '../../../core/api.js';
import { bodyData } from '../../../lib/body.js';
import type { Auth } from '../../types.js';
import type { CredentialService } from './service.js';

type Req = FastifyRequest<{ Params: { accountId: string; id: string } }>;

/** /sipp/credentials: SIP digest logins. Passwords go in and never come back out. */
export default async function credentials(
  app: FastifyInstance,
  opts: { auth: Auth; base: string; service: CredentialService },
): Promise<void> {
  const { service, base } = opts;
  const pre = { preHandler: requireAccount(opts.auth) };
  const id = (req: Req) => {
    assertId(req.params.id, 'credential_id');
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
  app.patch(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.patch(id(req), bodyData(req))),
  );
  app.delete(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.remove(id(req))),
  );
}
