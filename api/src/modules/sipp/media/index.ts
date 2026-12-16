import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { assertId, requireAccount, success, successPage } from '../../../core/api.js';
import { bodyData } from '../../../lib/body.js';
import type { MediaService } from './service.js';

type Req = FastifyRequest<{ Params: { accountId: string; id: string } }>;

/** /sipp/media: list, upload (base64 in data.content_base64), read and delete audio files. */
export default async function media(
  app: FastifyInstance,
  opts: { auth: Parameters<typeof requireAccount>[0]; base: string; service: MediaService },
): Promise<void> {
  const { service, base } = opts;
  const pre = { preHandler: requireAccount(opts.auth), bodyLimit: 30 * 1024 * 1024 };
  const id = (req: Req) => {
    assertId(req.params.id, 'media_id');
    return req.params.id;
  };

  app.get(base, pre, async (req: Req, reply: FastifyReply) =>
    successPage(req, reply, service.list()),
  );
  app.put(base, pre, async (req: Req, reply: FastifyReply) => {
    const data = bodyData(req);
    const content = Buffer.from(
      typeof data.content_base64 === 'string' ? data.content_base64 : '',
      'base64',
    );
    return success(req, reply, await service.create(String(data.name ?? ''), content), {}, 201);
  });
  app.get(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.get(id(req))),
  );
  app.delete(`${base}/:id`, pre, async (req: Req, reply: FastifyReply) =>
    success(req, reply, service.remove(id(req))),
  );
}
