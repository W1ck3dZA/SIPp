import { ApiError, ValidationError, toIso } from '../../../core/api.js';
import { checkPassword } from '../../../lib/password.js';
import type { Identity } from '../../../types/fastify.js';
import type { UserRepository } from './repository.js';
import type { User, UserPatch } from './types.js';

export const forbidden = () => new ApiError(403);
export const invalid = (field: string, rule: string, message: string) =>
  new ValidationError({ [field]: { [rule]: { message } } });
export const isAdmin = (who: Identity) => who.priv_level === 'admin';
export const lastAdmin = (repo: UserRepository, user: User) =>
  user.priv_level === 'admin' && repo.countAdmins() <= 1;

/** People may change their own name and password; only admins change email, role, or someone else. */
export function checkAllowed(who: Identity, id: string, input: UserPatch): void {
  const self = who.user_id === id;
  if (!isAdmin(who) && (!self || input.priv_level || input.email)) throw forbidden();
}

/** Email stays unique, the last admin stays an admin, and people prove their current password to change it. */
export function checkChanges(
  repo: UserRepository,
  user: User,
  input: UserPatch,
  self: boolean,
): void {
  if (input.email && input.email !== user.email && repo.byEmail(input.email)) {
    throw invalid('email', 'unique', 'Someone already uses this email');
  }
  if (input.priv_level === 'user' && lastAdmin(repo, user)) {
    throw invalid('priv_level', 'rejected', 'Keep at least one admin');
  }
  if (
    self &&
    input.password &&
    !checkPassword(input.current_password ?? '', repo.passwordHash(user.id))
  ) {
    throw invalid('current_password', 'rejected', 'Your current password is not right');
  }
}

export function applyPatch(user: User, input: UserPatch): User {
  return {
    ...user,
    ...(input.email && { email: input.email }),
    ...(input.name && { name: input.name }),
    ...(input.priv_level && { priv_level: input.priv_level }),
    updated: toIso(new Date()),
  };
}
