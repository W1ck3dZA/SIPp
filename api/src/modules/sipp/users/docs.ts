import { op, type Paths } from '../../../lib/openapi.js';

const BASE = '/v2/accounts/{accountId}/sipp/users';
const ids = ['id'];

export const userPaths: Paths = {
  [BASE]: {
    get: op('List the team', 'users', { list: true }),
    put: op('Add a team member', 'users', { status: 201, body: true }),
  },
  [`${BASE}/{id}`]: {
    get: op('Read a team member', 'users', { ids }),
    patch: op('Change a team member or your own password', 'users', { ids, body: true }),
    delete: op('Remove a team member', 'users', { ids }),
  },
};
