import type { FastifyInstance, FastifyRequest } from 'fastify';
import { apiStyle, requireAccount, success, validator } from '../../core/api.js';
import { bodyData } from '../../lib/body.js';
import type { Deps } from '../types.js';
import { createAuthService } from './service.js';

const PATHS = ['/v2/user_auth', '/v2/token_auth'];

/** Sign in with an email and password, check a saved token, sign out. Outside the account namespace. */
export default async function auth(app: FastifyInstance, deps: Deps): Promise<void> {
  apiStyle(app, PATHS);
  const service = createAuthService(deps.db, deps.config.sessionHours);
  const pre = { preHandler: requireAccount(deps.auth) };

  app.put('/v2/user_auth', async (req, reply) => {
    const data = bodyData(req);
    const v = validator();
    if (typeof data.username !== 'string' || !data.username)
      v.add('username', 'required', 'Enter your email');
    if (typeof data.password !== 'string' || !data.password)
      v.add('password', 'required', 'Enter your password');
    v.throw();
    const { token, identity } = service.signIn(String(data.username), String(data.password));
    return success(req, reply, identity, { auth_token: token }, 201);
  });

  app.get('/v2/token_auth', pre, async (req, reply) =>
    success(req, reply, service.whoAmI(req.auth!.user_id)),
  );

  app.delete('/v2/token_auth', pre, async (req, reply) => {
    service.signOut(tokenOf(req));
    return success(req, reply, { signed_out: true });
  });
}

const tokenOf = (req: FastifyRequest) => String(req.headers['x-auth-token'] ?? '');
