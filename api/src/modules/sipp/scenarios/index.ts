import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { assertId, requireAccount, success, successPage } from '../../../core/api.js';
import { bodyData } from '../../../lib/body.js';
import type { Auth } from '../../types.js';
import { parseInput } from './schema.js';
import type { ScenarioService } from './service.js';

type Req = FastifyRequest<{ Params: { accountId: string; id: string } }>;

/**
 * /sipp/scenarios: CRUD, plus /copies to duplicate one. /sipp/scenario_previews compiles steps without saving, for
 * the editor's XML tab.
 */
export default async function scenarios(
  app: FastifyInstance,
  opts: { auth: Auth; base: string; previews: string; service: ScenarioService },
): Promise<void> {
  const { service, base } = opts;
  const pre = { preHandler: requireAccount(opts.auth) };
  const id = (req: Req) => {
    assertId(req.params.id, 'scenario_id');
    return req.params.id;
  };
  const input = (req: Req) => parseInput(bodyData(req));

  app.get(base, pre, async (req: Req, reply: FastifyReply) =>
    successPage(req, reply, service.list()),
  );
  app.put(base, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.create(input(req)), {}, 201),
  );
  app.get(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.get(id(req))),
  );
  app.post(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.replace(id(req), input(req))),
  );
  app.patch(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.patch(id(req), bodyData(req))),
  );
  app.delete(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.remove(id(req))),
  );
  app.put(`${base}/:id/copies`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.copy(id(req)), {}, 201),
  );
  app.put(opts.previews, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.preview(input(req)), {}, 201),
  );
}
