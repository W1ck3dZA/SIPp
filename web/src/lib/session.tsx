import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, type ReactNode } from 'react';
import { call, get, token } from './api';
import type { Identity } from './types';

type Session = {
  me: Identity;
  /** /v2/accounts/{id}/sipp: every resource path starts here. */
  base: string;
  isAdmin: boolean;
  signOut: () => void;
};

const Ctx = createContext<Session | null>(null);

export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error('useSession outside SessionGate');
  return s;
}

/** Sign in and keep the token. Returns nothing: the gate re-reads who is signed in. */
export async function signIn(email: string, password: string): Promise<Identity> {
  const res = await call<Identity>('PUT', '/v2/user_auth', { username: email, password });
  if (res.auth_token) token.set(res.auth_token);
  return res.data;
}

/** Shows the sign-in page until there is a valid session, then the app with the session in context. */
export function SessionGate({
  signedOut,
  children,
}: {
  signedOut: ReactNode;
  children: ReactNode;
}) {
  const qc = useQueryClient();
  const who = useQuery({
    queryKey: ['me'],
    queryFn: () => (token.get() ? get<Identity>('/v2/token_auth') : null),
    retry: false,
    staleTime: 5 * 60_000,
  });
  const signOut = useCallback(() => {
    void call('DELETE', '/v2/token_auth').catch(() => undefined);
    token.clear();
    qc.clear();
    void qc.invalidateQueries({ queryKey: ['me'] });
  }, [qc]);
  useEffect(() => {
    const expired = () => {
      token.clear();
      qc.setQueryData(['me'], null);
    };
    window.addEventListener('sipp:signed-out', expired);
    return () => window.removeEventListener('sipp:signed-out', expired);
  }, [qc]);

  if (who.isPending)
    return (
      <div className="auth" aria-busy="true">
        <div className="spinner" role="status" aria-label="Loading" />
      </div>
    );
  const me = who.data;
  if (!me) return <>{signedOut}</>;
  const session = {
    me,
    base: `/v2/accounts/${me.account_id}/sipp`,
    isAdmin: me.priv_level === 'admin',
    signOut,
  };
  return <Ctx.Provider value={session}>{children}</Ctx.Provider>;
}
