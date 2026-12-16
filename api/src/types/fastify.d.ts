import 'fastify';

export type Identity = { account_id: string; user_id: string; priv_level: string };

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by requireAccount from src/core/api.js. */
    auth: Identity | null;
  }
}
