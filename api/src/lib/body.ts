import type { FastifyRequest } from 'fastify';

/** The `data` object of a request body ({"data": {...}}), or an empty object when it is missing. */
export function bodyData(req: FastifyRequest): Record<string, unknown> {
  const body = req.body as { data?: unknown } | undefined;
  return body && typeof body.data === 'object' && body.data !== null
    ? (body.data as Record<string, unknown>)
    : {};
}
