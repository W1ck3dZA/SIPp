// api.js: the shared API standard for Fastify services.
// Copy this file into src/core/ unchanged. Rules live in SKILL.md.
//
//   apiStyle(app, [BASE])     CORS, OPTIONS, X-Request-ID, error envelope, 404 catch-all
//   createTokenAuth({verify}) cached token check (verify(token, accountId) -> identity | null)
//   requireAccount(auth)      preHandler: 401 unless the token may use :accountId
//   requireAdmin              preHandler: 403 unless identity.priv_level === 'admin'
//   success(req, reply, data, extra, status)
//   validator() / ValidationError / ApiError
//   pageParams / successPage / encodeKey / decodeKey   key-based paging
//   newId / ID_PATTERN / assertId / toIso / parseTime

import { randomUUID } from 'node:crypto';

// ---- Values -----------------------------------------------------------------

export const ID_PATTERN = /^[0-9a-f]{32}$/;

export const newId = () => randomUUID().replace(/-/g, '');

/** Time on the wire: ISO 8601 in UTC to the second, e.g. 2026-10-09T12:04:00Z. */
export const toIso = (value) => {
  const date = value instanceof Date ? value : new Date(Number(value) * 1000); // numbers are Unix seconds
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
};

const ISO_TIME = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2}))?$/;

/** Read a client-sent time (a body field or a created_from / created_to filter) as a Date.
 *  A time must say its zone (Z or an offset); a bare date means midnight UTC. */
export function parseTime(value, field = 'time') {
  const ok = typeof value === 'string' && ISO_TIME.test(value) && !Number.isNaN(Date.parse(value));
  if (!ok) {
    throw new ValidationError({
      [field]: { format: { message: 'Use ISO 8601 in UTC, e.g. 2026-10-09T12:04:00Z' } },
    });
  }
  return new Date(value);
}

// ---- Errors -----------------------------------------------------------------

export const MESSAGES = {
  400: 'invalid data',
  401: 'invalid credentials',
  402: 'not enough credit to perform action',
  403: 'forbidden',
  404: 'bad identifier',
  405: 'method not allowed',
  409: 'conflicting documents',
  429: 'too many requests',
  500: 'internal error',
};

/** Throw this from any route. `data` is returned to the client, so keep it safe to show. */
export class ApiError extends Error {
  constructor(statusCode, message, data = {}) {
    super(message ?? MESSAGES[statusCode] ?? 'internal error');
    this.statusCode = statusCode;
    this.data = data;
  }
}

/** 400 invalid data. `errors` is { field: { rule: { message } } }. */
export class ValidationError extends ApiError {
  constructor(errors) {
    super(400, 'invalid data', errors);
  }
}

/** Collect every problem, then throw once, so the client sees them all together. */
export function validator() {
  const errors = {};
  return {
    add(field, rule, message) {
      (errors[field] ??= {})[rule] = { message };
    },
    throw() {
      if (Object.keys(errors).length) throw new ValidationError(errors);
    },
  };
}

/** 404 bad identifier for a path id that is malformed or unknown. */
export function assertId(id, key = 'id') {
  if (!ID_PATTERN.test(id)) throw new ApiError(404, 'bad identifier', { [key]: id });
}

// ---- Envelope ---------------------------------------------------------------

const tokenOf = (req) => req.headers['x-auth-token'] ?? '';

/** Reply with the success envelope. `extra` holds top-level fields such as paging. */
export function success(req, reply, data, extra = {}, status = 200) {
  reply.code(status);
  return { auth_token: tokenOf(req), data, ...extra, request_id: req.id, status: 'success' };
}

function errorHandler(err, req, reply) {
  const known = err instanceof ApiError;
  const parseFailure =
    !known && (err instanceof SyntaxError || String(err.code ?? '').startsWith('FST_ERR_CTP'));
  let status = 500;
  if (known) status = err.statusCode;
  else if (parseFailure) status = 400;
  else if (err.statusCode >= 400 && err.statusCode < 600) status = err.statusCode;

  let message = MESSAGES[status] ?? (status >= 500 ? 'internal error' : 'invalid data');
  if (known) message = err.message;
  else if (parseFailure) message = 'failed to parse request body';

  if (!known && status >= 500) req.log.error(err); // never leak the exception to the client

  reply.code(status).send({
    auth_token: tokenOf(req),
    data: known ? err.data : {},
    error: String(status),
    message,
    request_id: req.id,
    status: 'error',
  });
}

// ---- CORS, request id, error envelope, catch-all -----------------------------

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Auth-Token, If-Match, Accept',
  'Access-Control-Expose-Headers': 'X-Request-ID, X-Auth-Token, ETag',
};

/**
 * Call inside the plugin that owns the namespace, e.g. apiStyle(app, ['/v2/accounts/:accountId/messaging']).
 * Hooks and the error handler are scoped to that plugin by Fastify, so other plugins are untouched.
 * Register the app with genReqId: () => newId() so request_id looks like every other id.
 */
export function apiStyle(app, bases) {
  app.addHook('onRequest', async (req, reply) => {
    reply.header('X-Request-ID', req.id);
    for (const [name, value] of Object.entries(CORS)) reply.header(name, value);
  });
  app.setErrorHandler(errorHandler);
  for (const base of bases) {
    // Preflights and unknown paths get the standard answer, never a framework default.
    app.all(`${base}/*`, async (req, reply) => {
      if (req.method === 'OPTIONS') return reply.code(204).send();
      throw new ApiError(404, 'bad identifier');
    });
  }
}

// ---- Authentication ---------------------------------------------------------

/**
 * verify(token, accountId) -> identity | null, where identity looks like
 * { account_id, user_id, priv_level }. Throw (or reject) when the backing service is down:
 * the request is denied and the denial is not cached.
 */
export function createTokenAuth({
  verify,
  okSeconds = 300,
  failSeconds = 30,
  maxEntries = 10_000,
}) {
  const cache = new Map();
  return {
    async check(token, accountId) {
      const key = `${token}:${accountId ?? '*'}`;
      const hit = cache.get(key);
      if (hit && hit.until > Date.now()) return hit.identity;
      let identity;
      try {
        identity = (await verify(token, accountId)) ?? null;
      } catch {
        return null; // fail closed, don't cache
      }
      if (cache.size >= maxEntries) cache.clear();
      cache.set(key, { identity, until: Date.now() + (identity ? okSeconds : failSeconds) * 1000 });
      return identity;
    },
  };
}

/** preHandler. Needs app.decorateRequest('auth', null) once at startup. */
export const requireAccount = (auth) => async (req) => {
  const token = tokenOf(req);
  if (!token) throw new ApiError(401);
  const identity = await auth.check(token, req.params?.accountId);
  if (!identity) throw new ApiError(401);
  req.auth = identity;
};

export const requireAdmin = async (req) => {
  if (req.auth?.priv_level !== 'admin') throw new ApiError(403);
};

// ---- Paging -----------------------------------------------------------------

export const encodeKey = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

export function decodeKey(key) {
  try {
    return JSON.parse(Buffer.from(key, 'base64url').toString('utf8'));
  } catch {
    throw new ValidationError({
      start_key: { invalid: { message: 'start_key is not a valid key' } },
    });
  }
}

/** Read page_size, start_key, ascending and paginate from a query string. */
export function pageParams(query = {}) {
  const asked = parseInt(query.page_size, 10);
  return {
    pageSize: Math.min(Math.max(Number.isFinite(asked) ? asked : 50, 1), 100),
    startKey: query.start_key ? decodeKey(query.start_key) : undefined,
    rawStartKey: query.start_key || undefined,
    ascending: query.ascending === 'true',
    paginate: query.paginate !== 'false',
  };
}

/**
 * Reply with a page. Fetch pageSize + 1 rows: if you got the extra one there is a next page.
 * `nextKey` is whatever your storage needs to resume, e.g. [last.created, last.id].
 */
export function successPage(req, reply, rows, { rawStartKey, nextKey } = {}) {
  return success(req, reply, rows, {
    page_size: rows.length,
    ...(rawStartKey && { start_key: rawStartKey }),
    ...(nextKey && { next_start_key: encodeKey(nextKey) }),
  });
}
