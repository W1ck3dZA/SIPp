import { op, type Paths } from '../../../lib/openapi.js';

const BASE = '/v2/accounts/{accountId}/sipp/lists';
const ids = ['id'];

export const listPaths: Paths = {
  [BASE]: {
    get: op('List call lists', 'lists', { list: true }),
    put: op('Upload a call list as CSV', 'lists', { status: 201, body: true }),
  },
  [`${BASE}/{id}`]: {
    get: op('Read a call list with its first rows', 'lists', { ids }),
    post: op('Replace a call list with a new CSV', 'lists', { ids, body: true }),
    patch: op('Rename a call list', 'lists', { ids, body: true }),
    delete: op('Delete a call list', 'lists', { ids }),
  },
};
