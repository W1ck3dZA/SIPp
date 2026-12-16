import { createTokenAuth, toIso } from '../core/api.js';
import { accountId, one, type Db } from '../db/index.js';
import { hashToken } from '../lib/token.js';
import type { Identity } from '../types/fastify.js';

/**
 * verifyToken is the only place that knows where identities live: the sessions table. A token is valid while its
 * session has not expired and its user still exists, and only for the one team account.
 */
export function buildVerifyToken(db: Db) {
  return async (token: string, account?: string): Promise<Identity | null> => {
    const team = accountId(db);
    if (account && account !== team) return null;
    const row = one(
      db,
      `SELECT u.id, u.priv_level FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires > ?`,
      hashToken(token),
      toIso(new Date()),
    );
    if (!row) return null;
    return { account_id: team, user_id: String(row.id), priv_level: String(row.priv_level) };
  };
}

/** Short cache, so a removed user or a signed-out token stops working within 30 seconds. */
export const buildAuth = (db: Db) =>
  createTokenAuth({ verify: buildVerifyToken(db), okSeconds: 30, failSeconds: 5 });
