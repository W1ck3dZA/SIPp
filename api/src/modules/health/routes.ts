import type { FastifyInstance } from 'fastify';

/** Liveness for load balancers and systemd. Outside the API namespace, so it has no envelope or auth. */
export default async function health(app: FastifyInstance): Promise<void> {
  app.get('/health', async () => ({ status: 'ok' }));
}
