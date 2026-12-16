import { ApiError, newId, toIso } from '../../../core/api.js';
import { hashPassword } from '../../../lib/password.js';
import type { Identity } from '../../../types/fastify.js';
import type { UserRepository } from './repository.js';
import {
  applyPatch,
  checkAllowed,
  checkChanges,
  forbidden,
  invalid,
  isAdmin,
  lastAdmin,
} from './rules.js';
import type { User, UserInput, UserPatch } from './types.js';

function createUser(repo: UserRepository, input: UserInput): User {
  if (repo.byEmail(input.email))
    throw invalid('email', 'unique', 'Someone already uses this email');
  const now = toIso(new Date());
  const { email, name, priv_level } = input;
  const user: User = { id: newId(), email, name, priv_level, created: now, updated: now };
  repo.insert(user, hashPassword(input.password));
  return user;
}

/** Team accounts. Admins manage everyone; people change their own name and password. */
export function createUserService(repo: UserRepository) {
  const find = (id: string): User => {
    const user = repo.get(id);
    if (!user) throw new ApiError(404, 'bad identifier', { user_id: id });
    return user;
  };

  return {
    list: () => repo.list(),
    get(who: Identity, id: string) {
      if (!isAdmin(who) && who.user_id !== id) throw forbidden();
      return find(id);
    },
    create: (input: UserInput) => createUser(repo, input),
    patch(who: Identity, id: string, input: UserPatch): User {
      checkAllowed(who, id, input);
      const user = find(id);
      checkChanges(repo, user, input, who.user_id === id);
      if (input.password) repo.setPassword(id, hashPassword(input.password));
      const next = applyPatch(user, input);
      repo.save(next);
      return next;
    },
    remove(who: Identity, id: string): User {
      const user = find(id);
      if (who.user_id === id) throw invalid('user_id', 'rejected', 'You cannot remove yourself');
      if (lastAdmin(repo, user)) throw invalid('user_id', 'rejected', 'Keep at least one admin');
      repo.remove(id);
      return user;
    },
  };
}

export type UserService = ReturnType<typeof createUserService>;
