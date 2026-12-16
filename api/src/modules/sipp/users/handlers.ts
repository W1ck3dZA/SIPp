import type { FastifyReply, FastifyRequest } from 'fastify';
import { assertId, success, successPage } from '../../../core/api.js';
import { bodyData } from '../../../lib/body.js';
import { parseInput, parsePatch } from './schema.js';
import type { UserService } from './service.js';

type Req = FastifyRequest<{ Params: { accountId: string; id: string } }>;

/** Thin: read the request, call the service, shape the envelope. */
export function createUserHandlers(service: UserService) {
  const id = (req: Req) => {
    assertId(req.params.id, 'user_id');
    return req.params.id;
  };
  return {
    list: async (req: Req, reply: FastifyReply) => successPage(req, reply, service.list()),
    get: async (req: Req, reply: FastifyReply) =>
      success(req, reply, service.get(req.auth!, id(req))),
    create: async (req: Req, reply: FastifyReply) =>
      success(req, reply, service.create(parseInput(bodyData(req))), {}, 201),
    patch: async (req: Req, reply: FastifyReply) =>
      success(req, reply, service.patch(req.auth!, id(req), parsePatch(bodyData(req)))),
    remove: async (req: Req, reply: FastifyReply) =>
      success(req, reply, service.remove(req.auth!, id(req))),
  };
}
