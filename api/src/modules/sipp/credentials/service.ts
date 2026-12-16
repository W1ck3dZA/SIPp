import { ApiError, ValidationError, newId, toIso } from '../../../core/api.js';
import type { CredentialRepository } from './repository.js';
import { parseCredential } from './schema.js';
import type { Credential, StoredCredential } from './types.js';

/** "••••abcd" for passwords long enough that the last four give nothing useful away, otherwise dots. */
export const hint = (password: string) =>
  password.length >= 8 ? `••••${password.slice(-4)}` : '••••';

const present = ({ password, ...c }: StoredCredential): Credential => ({
  ...c,
  password_hint: hint(password),
});

const taken = () =>
  new ValidationError({ name: { unique: { message: 'A login with this name already exists' } } });

/** Logins for SIP digest authentication, shared by the team and chosen when a run starts. */
export function createCredentialService(repo: CredentialRepository) {
  const find = (id: string) => {
    const c = repo.get(id);
    if (!c) throw new ApiError(404, 'bad identifier', { credential_id: id });
    return c;
  };
  return {
    list: () => repo.list().map(present),
    get: (id: string) => present(find(id)),
    create(data: Record<string, unknown>): Credential {
      const input = parseCredential(data);
      if (repo.nameTaken(input.name)) throw taken();
      const now = toIso(new Date());
      const c: StoredCredential = { ...input, id: newId(), created: now, updated: now };
      repo.insert(c);
      return present(c);
    },
    /** Change the sent fields; a password replaces the stored one. */
    patch(id: string, data: Record<string, unknown>): Credential {
      const current = find(id);
      const input = parseCredential(data, current);
      if (repo.nameTaken(input.name, id)) throw taken();
      const c: StoredCredential = { ...current, ...input, updated: toIso(new Date()) };
      repo.save(c);
      return present(c);
    },
    remove(id: string): Credential {
      const c = find(id);
      repo.remove(id);
      return present(c);
    },
    /** For starting a run: the stored login, password included. */
    forRun: find,
  };
}

export type CredentialService = ReturnType<typeof createCredentialService>;
