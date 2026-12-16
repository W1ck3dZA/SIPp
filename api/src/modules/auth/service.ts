import { ApiError, newId, toIso } from '../../core/api.js';
import { accountId, one, run, type Db } from '../../db/index.js';
import { checkPassword, hashPassword } from '../../lib/password.js';
import { hashToken, newToken } from '../../lib/token.js';

const denied = () => new ApiError(401);

/** Sign-in and sessions. No HTTP types in here. */
export function createAuthService(db: Db, sessionHours: number) {
  return {
    signIn(email: string, password: string) {
      const user = one(db, 'SELECT * FROM users WHERE email = ?', email.trim().toLowerCase());
      if (!user || !checkPassword(password, String(user.password_hash))) throw denied();
      const token = newToken();
      const now = new Date();
      const expires = new Date(now.getTime() + sessionHours * 3600_000);
      run(
        db,
        'INSERT INTO sessions (token_hash, user_id, created, expires) VALUES (?, ?, ?, ?)',
        hashToken(token),
        String(user.id),
        toIso(now),
        toIso(expires),
      );
      run(db, 'DELETE FROM sessions WHERE expires < ?', toIso(now));
      return { token, identity: identityOf(db, user) };
    },

    whoAmI(userId: string) {
      const user = one(db, 'SELECT * FROM users WHERE id = ?', userId);
      if (!user) throw denied();
      return identityOf(db, user);
    },

    signOut(token: string) {
      run(db, 'DELETE FROM sessions WHERE token_hash = ?', hashToken(token));
    },
  };
}

function identityOf(db: Db, user: Record<string, unknown>) {
  return {
    account_id: accountId(db),
    user_id: String(user.id),
    priv_level: String(user.priv_level),
    name: String(user.name),
    email: String(user.email),
  };
}

/** The first admin, from the environment, when there are no users yet. */
export function ensureFirstAdmin(db: Db, email: string, password: string): void {
  if (one(db, 'SELECT id FROM users LIMIT 1')) return;
  if (!email || !password) {
    // With nobody to sign in as, the portal would be locked: stop and say why.
    throw new Error(
      'No users yet: set SIPP_API_ADMIN_EMAIL and SIPP_API_ADMIN_PASSWORD for the first admin',
    );
  }
  const now = toIso(new Date());
  run(
    db,
    `INSERT INTO users (id, email, name, priv_level, password_hash, created, updated)
     VALUES (?, ?, ?, 'admin', ?, ?, ?)`,
    newId(),
    email.trim().toLowerCase(),
    email.split('@')[0] ?? email,
    hashPassword(password),
    now,
    now,
  );
}
