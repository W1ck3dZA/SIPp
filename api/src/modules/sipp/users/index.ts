import type { FastifyInstance } from 'fastify';
import { requireAccount, requireAdmin } from '../../../core/api.js';
import type { Deps } from '../../types.js';
import { createUserHandlers } from './handlers.js';
import { createUserRepository } from './repository.js';
import { createUserService } from './service.js';

/** /sipp/users: admins invite and manage the team; everyone can read and change their own account. */
export default async function users(
  app: FastifyInstance,
  opts: Deps & { base: string },
): Promise<void> {
  const h = createUserHandlers(createUserService(createUserRepository(opts.db)));
  const signedIn = requireAccount(opts.auth);
  const pre = { preHandler: signedIn };
  const admin = { preHandler: [signedIn, requireAdmin] };
  app.get(opts.base, admin, h.list);
  app.put(opts.base, admin, h.create);
  app.get(`${opts.base}/:id`, pre, h.get);
  app.patch(`${opts.base}/:id`, pre, h.patch);
  app.delete(`${opts.base}/:id`, admin, h.remove);
}
