import { op, type Paths } from '../../lib/openapi.js';

export const authPaths: Paths = {
  '/v2/user_auth': {
    put: op('Sign in with an email and password', 'auth', {
      status: 201,
      body: true,
      global: true,
      open: true,
    }),
  },
  '/v2/token_auth': {
    get: op('Check a saved token', 'auth', { global: true }),
    delete: op('Sign out', 'auth', { global: true }),
  },
};
